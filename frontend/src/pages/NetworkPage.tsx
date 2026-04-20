import { useDeferredValue, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { networkApi } from '@/lib/api';
import { cn, getPhotoUrl } from '@/lib/utils';
import Layout from '@/components/Layout';
import AppBar from '@/components/AppBar';
import Chip from '@/components/ui/Chip';
import EmptyState from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EventIcon, NetworkIcon, PeopleIcon, SearchIcon, TagIcon } from '@/components/ui/icons';
import type { NetworkEdge, NetworkGraphResponse, NetworkNode, NetworkNodeType } from '@robodex/shared';

type ExpandableNodeType = Exclude<NetworkNodeType, 'contact'>;

interface GraphIndex {
  adjacency: Map<string, Set<string>>;
  degreeById: Map<string, number>;
  nodesById: Map<string, NetworkNode>;
}

interface VisibleGraph {
  primaryIds: string[];
  secondaryIds: string[];
  visibleEdges: NetworkEdge[];
}

interface PositionedNode {
  x: number;
  y: number;
}

interface DragState {
  nodeId: string;
  offsetX: number;
  offsetY: number;
}

const TYPE_ORDER: NetworkNodeType[] = ['contact', 'tag', 'event', 'company'];
const FILTERABLE_TYPES: ExpandableNodeType[] = ['tag', 'event', 'company'];
const GRAPH_CENTER = { x: 500, y: 320 };
const GRAPH_VIEW_BOX = '0 0 1000 640';
const GRAPH_VIEWPORT_WIDTH = 1000;
const GRAPH_VIEWPORT_HEIGHT = 640;
const MIN_ZOOM = 0.7;
const MAX_ZOOM = 2;
const ZOOM_STEP = 0.2;

function getNodeColor(node: NetworkNode): string {
  if (node.type === 'tag') {
    return node.color || '#22c55e';
  }

  if (node.type === 'event') {
    return '#f59e0b';
  }

  if (node.type === 'company') {
    return '#0f766e';
  }

  return '#6366f1';
}

function getNodeRadius(node: NetworkNode, focused: boolean): number {
  if (focused) {
    return 24;
  }

  if (node.type === 'contact') {
    return 16;
  }

  return 13;
}

function getTypeLabel(type: NetworkNodeType): string {
  if (type === 'tag') return 'Tag';
  if (type === 'event') return 'Event';
  if (type === 'company') return 'Company';
  return 'Contact';
}

function sortNodeIds(nodeIds: string[], nodesById: Map<string, NetworkNode>): string[] {
  return [...nodeIds].sort((leftId, rightId) => {
    const left = nodesById.get(leftId);
    const right = nodesById.get(rightId);

    if (!left || !right) {
      return leftId.localeCompare(rightId);
    }

    const typeDelta = TYPE_ORDER.indexOf(left.type) - TYPE_ORDER.indexOf(right.type);
    if (typeDelta !== 0) {
      return typeDelta;
    }

    return left.label.localeCompare(right.label);
  });
}

function buildGraphIndex(graph: NetworkGraphResponse): GraphIndex {
  const adjacency = new Map<string, Set<string>>();
  const degreeById = new Map<string, number>();
  const nodesById = new Map(graph.nodes.map((node) => [node.id, node]));

  for (const edge of graph.edges) {
    if (!adjacency.has(edge.source)) {
      adjacency.set(edge.source, new Set());
    }
    if (!adjacency.has(edge.target)) {
      adjacency.set(edge.target, new Set());
    }

    adjacency.get(edge.source)?.add(edge.target);
    adjacency.get(edge.target)?.add(edge.source);
  }

  for (const node of graph.nodes) {
    degreeById.set(node.id, adjacency.get(node.id)?.size || 0);
  }

  return { adjacency, degreeById, nodesById };
}

function getDefaultFocusNodeId(graph: NetworkGraphResponse, index: GraphIndex, query: string): string | null {
  if (graph.nodes.length === 0) {
    return null;
  }

  const normalizedQuery = query.trim().toLowerCase();
  if (normalizedQuery) {
    for (const type of TYPE_ORDER) {
      const match = graph.nodes.find(
        (node) => node.type === type && node.label.toLowerCase().includes(normalizedQuery)
      );
      if (match) {
        return match.id;
      }
    }
  }

  const ranked = [...graph.nodes].sort((left, right) => {
    if (left.type !== right.type) {
      return TYPE_ORDER.indexOf(left.type) - TYPE_ORDER.indexOf(right.type);
    }

    return (index.degreeById.get(right.id) || 0) - (index.degreeById.get(left.id) || 0);
  });

  return ranked[0]?.id || null;
}

function buildVisibleGraph(graph: NetworkGraphResponse, index: GraphIndex, focusNodeId: string, showContext: boolean): VisibleGraph {
  const primaryIds = sortNodeIds(Array.from(index.adjacency.get(focusNodeId) || []), index.nodesById);
  const primarySet = new Set(primaryIds);
  const secondarySet = new Set<string>();

  if (showContext) {
    for (const nodeId of primaryIds) {
      for (const neighborId of index.adjacency.get(nodeId) || []) {
        if (neighborId !== focusNodeId && !primarySet.has(neighborId)) {
          secondarySet.add(neighborId);
        }
      }
    }
  }

  const secondaryIds = sortNodeIds(Array.from(secondarySet), index.nodesById);
  const visibleIds = new Set([focusNodeId, ...primaryIds, ...secondaryIds]);
  const visibleEdges = graph.edges.filter((edge) => visibleIds.has(edge.source) && visibleIds.has(edge.target));

  return {
    primaryIds,
    secondaryIds,
    visibleEdges,
  };
}

function positionRing(nodeIds: string[], radius: number, positions: Map<string, PositionedNode>): void {
  if (nodeIds.length === 0) {
    return;
  }

  if (nodeIds.length === 1) {
    positions.set(nodeIds[0], {
      x: GRAPH_CENTER.x + radius,
      y: GRAPH_CENTER.y,
    });
    return;
  }

  const step = (Math.PI * 2) / nodeIds.length;
  for (const [index, nodeId] of nodeIds.entries()) {
    const angle = -Math.PI / 2 + (index * step);
    positions.set(nodeId, {
      x: GRAPH_CENTER.x + Math.cos(angle) * radius,
      y: GRAPH_CENTER.y + Math.sin(angle) * radius,
    });
  }
}

function layoutGraph(focusNodeId: string, visibleGraph: VisibleGraph): Map<string, PositionedNode> {
  const positions = new Map<string, PositionedNode>();
  positions.set(focusNodeId, GRAPH_CENTER);

  const primaryRadius = Math.max(180, Math.min(280, 170 + visibleGraph.primaryIds.length * 10));
  const secondaryRadius = primaryRadius + 150;

  positionRing(visibleGraph.primaryIds, primaryRadius, positions);
  positionRing(visibleGraph.secondaryIds, secondaryRadius, positions);

  return positions;
}

function truncateLabel(label: string, maxLength: number = 18): string {
  return label.length > maxLength ? `${label.slice(0, maxLength - 1)}...` : label;
}

function getNodeClipId(nodeId: string): string {
  return `network-node-${nodeId.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
}

function clampPosition(position: PositionedNode, padding: number = 32): PositionedNode {
  return {
    x: Math.min(Math.max(position.x, padding), GRAPH_VIEWPORT_WIDTH - padding),
    y: Math.min(Math.max(position.y, padding), GRAPH_VIEWPORT_HEIGHT - padding),
  };
}

function clampZoom(zoom: number): number {
  return Math.min(Math.max(zoom, MIN_ZOOM), MAX_ZOOM);
}

function getNodeRoute(node: NetworkNode): string | null {
  if (node.type === 'contact' && node.contact_id) {
    return `/contacts/${node.contact_id}`;
  }

  if (node.type === 'event' && node.event_id) {
    return `/events/${node.event_id}`;
  }

  return null;
}

export default function NetworkPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggedNodeRef = useRef(false);
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const routeQuery = searchParams.get('q') || '';
  const routeFocus = searchParams.get('focus') || '';
  const [searchQuery, setSearchQuery] = useState(routeQuery);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(routeFocus || null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [showContext, setShowContext] = useState(true);
  const [isExpanded, setIsExpanded] = useState(false);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [manualPositions, setManualPositions] = useState<Record<string, PositionedNode>>({});
  const [zoom, setZoom] = useState(1);
  const [selectedTypes, setSelectedTypes] = useState<ExpandableNodeType[]>(['tag', 'event', 'company']);
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const includedTypes: NetworkNodeType[] = ['contact', ...selectedTypes];

  const { data: graph, isLoading, isError, refetch } = useQuery({
    queryKey: ['network-graph', deferredSearchQuery, selectedTypes.join(',')],
    queryFn: () => networkApi.getGraph({
      q: deferredSearchQuery,
      limit: 80,
      types: includedTypes,
    }),
  });

  const index = graph ? buildGraphIndex(graph) : null;
  const effectiveFocusNodeId = graph && index
    ? (selectedNodeId && index.nodesById.has(selectedNodeId)
        ? selectedNodeId
        : routeFocus && index.nodesById.has(routeFocus)
          ? routeFocus
          : getDefaultFocusNodeId(graph, index, deferredSearchQuery))
    : null;
  const visibleGraph = graph && index && effectiveFocusNodeId
    ? buildVisibleGraph(graph, index, effectiveFocusNodeId, showContext)
    : null;
  const positions = effectiveFocusNodeId && visibleGraph ? layoutGraph(effectiveFocusNodeId, visibleGraph) : new Map();

  if (visibleGraph) {
    const visibleNodeIds = new Set<string>([
      effectiveFocusNodeId || '',
      ...visibleGraph.primaryIds,
      ...visibleGraph.secondaryIds,
    ]);

    for (const [nodeId, position] of Object.entries(manualPositions)) {
      if (visibleNodeIds.has(nodeId)) {
        positions.set(nodeId, position);
      }
    }
  }

  const selectedNode = effectiveFocusNodeId && index ? index.nodesById.get(effectiveFocusNodeId) || null : null;
  const selectedNeighbors = selectedNode && index
    ? sortNodeIds(Array.from(index.adjacency.get(selectedNode.id) || []), index.nodesById)
        .map((nodeId) => index.nodesById.get(nodeId))
        .filter((node): node is NetworkNode => Boolean(node))
    : [];
  const matchingNodes = graph && index && deferredSearchQuery.trim()
    ? sortNodeIds(
        graph.nodes
          .filter((node) => node.label.toLowerCase().includes(deferredSearchQuery.trim().toLowerCase()))
          .map((node) => node.id),
        index.nodesById,
      )
        .slice(0, 8)
        .map((nodeId) => index.nodesById.get(nodeId))
        .filter((node): node is NetworkNode => Boolean(node))
    : [];

  const getSvgCoordinates = (clientX: number, clientY: number): PositionedNode | null => {
    const svg = svgRef.current;
    if (!svg) {
      return null;
    }

    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      return null;
    }

    const rawX = ((clientX - rect.left) / rect.width) * GRAPH_VIEWPORT_WIDTH;
    const rawY = ((clientY - rect.top) / rect.height) * GRAPH_VIEWPORT_HEIGHT;

    return {
      x: GRAPH_CENTER.x + ((rawX - GRAPH_CENTER.x) / zoom),
      y: GRAPH_CENTER.y + ((rawY - GRAPH_CENTER.y) / zoom),
    };
  };

  const handleNodeMouseDown = (event: React.MouseEvent<SVGGElement>, nodeId: string): void => {
    event.preventDefault();

    const pointerPosition = getSvgCoordinates(event.clientX, event.clientY);
    const nodePosition = positions.get(nodeId);
    if (!pointerPosition || !nodePosition) {
      return;
    }

    dragCleanupRef.current?.();

    draggedNodeRef.current = false;
    const nextDragState = {
      nodeId,
      offsetX: pointerPosition.x - nodePosition.x,
      offsetY: pointerPosition.y - nodePosition.y,
    };
    setDragState(nextDragState);

    const handleDragMove = (clientX: number, clientY: number): void => {
      const nextPointerPosition = getSvgCoordinates(clientX, clientY);
      if (!nextPointerPosition) {
        return;
      }

      draggedNodeRef.current = true;
      setManualPositions((current) => ({
        ...current,
        [nextDragState.nodeId]: clampPosition({
          x: nextPointerPosition.x - nextDragState.offsetX,
          y: nextPointerPosition.y - nextDragState.offsetY,
        }),
      }));
    };

    const handleMouseMove = (mouseEvent: MouseEvent): void => {
      handleDragMove(mouseEvent.clientX, mouseEvent.clientY);
    };

    const cleanup = (): void => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      dragCleanupRef.current = null;
      setDragState(null);
    };

    const handleMouseUp = (): void => {
      cleanup();
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    dragCleanupRef.current = cleanup;
  };

  const resetLayout = (): void => {
    setManualPositions({});
  };

  const resetFocus = (): void => {
    setSelectedNodeId(null);
  };

  const zoomIn = (): void => {
    setZoom((current) => clampZoom(current + ZOOM_STEP));
  };

  const zoomOut = (): void => {
    setZoom((current) => clampZoom(current - ZOOM_STEP));
  };

  const resetZoom = (): void => {
    setZoom(1);
  };

  return (
    <Layout>
      <AppBar
        title="Network"
        showSearch
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        actions={
          <Button variant="text" size="sm" onClick={() => refetch()}>
            Refresh
          </Button>
        }
      />

      <div className="max-w-7xl mx-auto px-4 py-4 sm:px-6 sm:py-6 space-y-6">
        <div className="flex flex-wrap items-center gap-2">
          {FILTERABLE_TYPES.map((type) => {
            const selected = selectedTypes.includes(type);
            return (
              <Chip
                key={type}
                label={type === 'company' ? 'Companies' : `${getTypeLabel(type)}s`}
                selected={selected}
                variant="outlined"
                onClick={() => {
                  setSelectedNodeId(null);
                  setSelectedTypes((current) => (
                    current.includes(type)
                      ? current.filter((value) => value !== type)
                      : [...current, type]
                  ));
                }}
              />
            );
          })}

          <Chip
            label="Expand context"
            selected={showContext}
            variant="outlined"
            onClick={() => setShowContext((current) => !current)}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Card variant="filled">
            <CardContent className="py-4">
              <div className="text-sm text-on-surface-variant">Contacts</div>
              <div className="text-2xl font-semibold text-on-surface">{graph?.total_contacts ?? 0}</div>
            </CardContent>
          </Card>
          <Card variant="filled">
            <CardContent className="py-4">
              <div className="text-sm text-on-surface-variant">Nodes</div>
              <div className="text-2xl font-semibold text-on-surface">{graph?.nodes.length ?? 0}</div>
            </CardContent>
          </Card>
          <Card variant="filled">
            <CardContent className="py-4">
              <div className="text-sm text-on-surface-variant">Links</div>
              <div className="text-2xl font-semibold text-on-surface">{graph?.edges.length ?? 0}</div>
            </CardContent>
          </Card>
          <Card variant="filled">
            <CardContent className="py-4">
              <div className="text-sm text-on-surface-variant">Focus</div>
              <div className="text-lg font-semibold text-on-surface truncate">{selectedNode?.label || 'None'}</div>
            </CardContent>
          </Card>
        </div>

        {isLoading ? (
          <Card>
            <CardContent className="py-16 flex items-center justify-center">
              <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </CardContent>
          </Card>
        ) : isError ? (
          <Card>
            <CardContent>
              <EmptyState
                icon={<NetworkIcon size={28} />}
                title="Could not load the network"
                description="Try refreshing the graph."
                action={<Button onClick={() => refetch()}>Retry</Button>}
              />
            </CardContent>
          </Card>
        ) : !graph || graph.nodes.length === 0 ? (
          <Card>
            <CardContent>
              <EmptyState
                icon={<NetworkIcon size={28} />}
                title={deferredSearchQuery.trim() ? 'No matching connections' : 'No network data yet'}
                description={deferredSearchQuery.trim()
                  ? 'Try a broader search or re-enable more node types.'
                  : 'Create contacts, tags, events, and company links to explore your network visually.'}
              />
            </CardContent>
          </Card>
        ) : (
          <div className={cn(
            'grid gap-6',
            isExpanded ? 'xl:grid-cols-1' : 'xl:grid-cols-[minmax(0,1.6fr)_360px]'
          )}>
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardTitle>Explorer</CardTitle>
                    <CardDescription>
                      Search for a person, tag, event, or company, then click nodes to re-center the graph, drag nodes to rearrange them, zoom in for detail, and expand the canvas when you need more room.
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outlined" size="sm" onClick={resetLayout}>
                      Reset layout
                    </Button>
                    <Button
                      variant="tonal"
                      size="sm"
                      onClick={() => setIsExpanded((current) => !current)}
                    >
                      {isExpanded ? 'Collapse' : 'Expand'}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="relative rounded-[var(--radius-md)] border border-outline-variant bg-surface overflow-hidden">
                  <div className="absolute top-3 right-3 z-10 flex items-center gap-2 rounded-full bg-surface-container/95 p-2 shadow-[var(--shadow-elevation-2)] backdrop-blur-sm">
                    <Button
                      variant="outlined"
                      size="icon"
                      onClick={zoomOut}
                      disabled={zoom <= MIN_ZOOM}
                      aria-label="Zoom out"
                      title="Zoom out"
                    >
                      -
                    </Button>
                    <button
                      type="button"
                      onClick={resetZoom}
                      disabled={zoom === 1}
                      className="min-w-12 text-sm font-medium text-on-surface disabled:opacity-38 cursor-pointer"
                      aria-label="Reset zoom"
                      title="Reset zoom"
                    >
                      {Math.round(zoom * 100)}%
                    </button>
                    <Button
                      variant="outlined"
                      size="icon"
                      onClick={zoomIn}
                      disabled={zoom >= MAX_ZOOM}
                      aria-label="Zoom in"
                      title="Zoom in"
                    >
                      +
                    </Button>
                    <Button
                      variant="outlined"
                      size="sm"
                      onClick={resetFocus}
                      aria-label="Reset focus"
                      title="Reset focus"
                    >
                      Focus
                    </Button>
                    <Button
                      variant="outlined"
                      size="sm"
                      onClick={resetLayout}
                      aria-label="Reset layout"
                      title="Reset layout"
                    >
                      Layout
                    </Button>
                  </div>
                  <svg
                    ref={svgRef}
                    viewBox={GRAPH_VIEW_BOX}
                    className={cn(
                      'w-full bg-[radial-gradient(circle_at_center,rgba(99,102,241,0.08),transparent_45%)] touch-none select-none',
                      isExpanded ? 'h-[78vh] min-h-[720px]' : 'h-[560px]'
                    )}
                    data-testid="network-graph"
                    onMouseLeave={() => setHoveredNodeId(null)}
                  >
                    <g transform={`translate(${GRAPH_CENTER.x} ${GRAPH_CENTER.y}) scale(${zoom}) translate(${-GRAPH_CENTER.x} ${-GRAPH_CENTER.y})`}>
                    {visibleGraph?.visibleEdges.map((edge) => {
                      const source = positions.get(edge.source);
                      const target = positions.get(edge.target);
                      if (!source || !target) {
                        return null;
                      }

                      const active = !hoveredNodeId || edge.source === hoveredNodeId || edge.target === hoveredNodeId;

                      return (
                        <line
                          key={edge.id}
                          x1={source.x}
                          y1={source.y}
                          x2={target.x}
                          y2={target.y}
                          stroke={edge.type === 'contact_event' ? '#f59e0b' : edge.type === 'contact_company' ? '#0f766e' : '#22c55e'}
                          strokeOpacity={active ? 0.45 : 0.12}
                          strokeWidth={edge.type === 'contact_event' ? 2.5 : 2}
                        />
                      );
                    })}

                    {selectedNode && positions.get(selectedNode.id) && (() => {
                      const selectedPosition = positions.get(selectedNode.id);
                      if (!selectedPosition) {
                        return null;
                      }

                      return (
                        <circle
                          cx={selectedPosition.x}
                          cy={selectedPosition.y}
                          r={70}
                          fill="rgba(99, 102, 241, 0.08)"
                          stroke="rgba(99, 102, 241, 0.25)"
                          strokeWidth={2}
                        />
                      );
                    })()}

                    {[selectedNode?.id, ...(visibleGraph?.primaryIds || []), ...(visibleGraph?.secondaryIds || [])]
                      .filter((nodeId): nodeId is string => Boolean(nodeId))
                      .map((nodeId) => {
                        const node = index?.nodesById.get(nodeId);
                        const position = positions.get(nodeId);
                        if (!node || !position) {
                          return null;
                        }

                        const focused = node.id === effectiveFocusNodeId;
                        const hovered = node.id === hoveredNodeId;
                        const connectedToHovered = hoveredNodeId ? index?.adjacency.get(hoveredNodeId)?.has(node.id) : false;
                        const muted = hoveredNodeId ? !hovered && !connectedToHovered : false;
                        const radius = getNodeRadius(node, focused);
                        const fill = getNodeColor(node);
                        const opacity = muted ? 0.18 : 1;
                        const photoUrl = node.type === 'contact' && node.photo_path ? getPhotoUrl(node.photo_path) : null;
                        const clipId = getNodeClipId(node.id);

                        return (
                          <g
                            key={node.id}
                            transform={`translate(${position.x}, ${position.y})`}
                            className={cn('cursor-pointer', dragState?.nodeId === node.id && 'cursor-grabbing')}
                            data-testid={`network-node-${node.id}`}
                            data-position={`${Math.round(position.x)},${Math.round(position.y)}`}
                            onClick={() => {
                              if (draggedNodeRef.current) {
                                draggedNodeRef.current = false;
                                return;
                              }

                              setSelectedNodeId(node.id);
                            }}
                            onMouseEnter={() => setHoveredNodeId(node.id)}
                            onMouseDown={(event) => handleNodeMouseDown(event, node.id)}
                          >
                            {node.type === 'contact' ? (
                              <>
                                <circle
                                  r={radius}
                                  fill={photoUrl ? 'white' : fill}
                                  fillOpacity={opacity}
                                  stroke={focused ? '#111827' : 'white'}
                                  strokeWidth={focused ? 3 : 2}
                                />
                                {photoUrl ? (
                                  <>
                                    <clipPath id={clipId}>
                                      <circle r={radius - 1.5} />
                                    </clipPath>
                                    <image
                                      href={photoUrl}
                                      x={-radius}
                                      y={-radius}
                                      width={radius * 2}
                                      height={radius * 2}
                                      preserveAspectRatio="xMidYMid slice"
                                      clipPath={`url(#${clipId})`}
                                      opacity={opacity}
                                    />
                                  </>
                                ) : null}
                              </>
                            ) : node.type === 'event' ? (
                              <rect
                                x={-radius}
                                y={-radius}
                                width={radius * 2}
                                height={radius * 2}
                                transform="rotate(45)"
                                fill={fill}
                                fillOpacity={opacity}
                                stroke={focused ? '#111827' : 'white'}
                                strokeWidth={focused ? 3 : 2}
                                rx={4}
                              />
                            ) : (
                              <rect
                                x={-radius}
                                y={-radius * 0.75}
                                width={radius * 2}
                                height={radius * 1.5}
                                fill={fill}
                                fillOpacity={opacity}
                                stroke={focused ? '#111827' : 'white'}
                                strokeWidth={focused ? 3 : 2}
                                rx={node.type === 'tag' ? 12 : 6}
                              />
                            )}

                            <text
                              y={radius + 20}
                              textAnchor="middle"
                              className="fill-on-surface text-[12px] font-medium"
                              style={{ opacity: muted ? 0.3 : 1 }}
                            >
                              {truncateLabel(node.label)}
                            </text>

                            <title>{`${node.label}${node.secondary_label ? ` • ${node.secondary_label}` : ''}`}</title>
                          </g>
                        );
                      })}
                    </g>
                  </svg>
                </div>
              </CardContent>
            </Card>

            <div className={cn('space-y-6', isExpanded && 'xl:grid xl:grid-cols-3 xl:gap-6 xl:space-y-0')}>
              <Card>
                <CardHeader>
                  <CardTitle>{selectedNode?.label || 'Overview'}</CardTitle>
                  <CardDescription>
                    {selectedNode
                      ? `${getTypeLabel(selectedNode.type)} with ${selectedNeighbors.length} direct connection${selectedNeighbors.length === 1 ? '' : 's'}.`
                      : 'Select a node to inspect its neighborhood.'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {selectedNode?.secondary_label && (
                    <div className="text-sm text-on-surface-variant">{selectedNode.secondary_label}</div>
                  )}

                  {selectedNode && (
                    <div className="flex flex-wrap gap-2">
                      <Chip label={getTypeLabel(selectedNode.type)} size="sm" />
                      {selectedNeighbors.filter((node) => node.type === 'contact').length > 0 && (
                        <Chip
                          label={`${selectedNeighbors.filter((node) => node.type === 'contact').length} contacts`}
                          size="sm"
                          variant="outlined"
                        />
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {selectedNode && getNodeRoute(selectedNode) && (
                      <Button variant="tonal" onClick={() => navigate(getNodeRoute(selectedNode) || '/')}>
                        Open detail
                      </Button>
                    )}
                    <Button variant="outlined" onClick={resetFocus}>
                      Reset focus
                    </Button>
                    {searchQuery && (
                      <Button variant="text" onClick={() => setSearchQuery('')}>
                        Clear search
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Connected Nodes</CardTitle>
                  <CardDescription>
                    Click any result to move the graph center there.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {selectedNeighbors.length > 0 ? selectedNeighbors.map((node) => (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => setSelectedNodeId(node.id)}
                      className="w-full text-left rounded-[var(--radius-sm)] border border-outline-variant px-3 py-3 hover:bg-on-surface/6 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-medium text-on-surface truncate">{node.label}</div>
                          {node.secondary_label && (
                            <div className="text-sm text-on-surface-variant truncate">{node.secondary_label}</div>
                          )}
                        </div>
                        <Chip label={getTypeLabel(node.type)} size="sm" variant="outlined" />
                      </div>
                    </button>
                  )) : (
                    <div className="text-sm text-on-surface-variant">No visible connections for the current focus.</div>
                  )}
                </CardContent>
              </Card>

              {matchingNodes.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>Search Matches</CardTitle>
                    <CardDescription>
                      Matches inside the current graph slice for &quot;{deferredSearchQuery}&quot;.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {matchingNodes.map((node) => (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => setSelectedNodeId(node.id)}
                        className="w-full text-left rounded-[var(--radius-sm)] bg-surface-container-high px-3 py-3 hover:bg-surface-container-highest transition-colors cursor-pointer"
                      >
                        <div className="font-medium text-on-surface truncate">{node.label}</div>
                        <div className="text-sm text-on-surface-variant">{getTypeLabel(node.type)}</div>
                      </button>
                    ))}
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardHeader>
                  <CardTitle>Legend</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center gap-3 text-sm text-on-surface">
                    <span className="w-3 h-3 rounded-full bg-[#6366f1]" />
                    <PeopleIcon size={16} />
                    Contacts
                  </div>
                  <div className="flex items-center gap-3 text-sm text-on-surface">
                    <span className="w-3 h-3 rounded-[6px] bg-[#22c55e]" />
                    <TagIcon size={16} />
                    Tags
                  </div>
                  <div className="flex items-center gap-3 text-sm text-on-surface">
                    <span className="w-3 h-3 rotate-45 bg-[#f59e0b]" />
                    <EventIcon size={16} />
                    Events
                  </div>
                  <div className="flex items-center gap-3 text-sm text-on-surface">
                    <span className="w-3 h-3 rounded-[4px] bg-[#0f766e]" />
                    <SearchIcon size={16} />
                    Companies
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
