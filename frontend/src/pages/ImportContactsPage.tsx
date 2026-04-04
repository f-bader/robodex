import { useState, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import Papa from 'papaparse';
import Layout from '@/components/Layout';
import AppBar from '@/components/AppBar';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import EmptyState from '@/components/ui/EmptyState';
import { showSnackbar } from '@/components/ui/Snackbar';
import { UploadIcon, CheckIcon } from '@/components/ui/icons';
import { contactApi } from '@/lib/api';
import type { ImportContactItem } from '@robodex/shared';

interface ParsedContact extends ImportContactItem {
  _rowIndex: number;
  _selected: boolean;
}

/**
 * Parse labels string from Google Contacts CSV.
 * Labels are separated by " ::: ". Strip "* " prefix from starred/system labels.
 */
function parseLabels(labelsStr: string | undefined): string[] {
  if (!labelsStr || labelsStr.trim() === '') return [];
  return labelsStr
    .split(' ::: ')
    .map((l) => l.trim())
    .filter((l) => l !== '')
    .map((l) => (l.startsWith('* ') ? l.slice(2) : l))
    .filter((l) => l !== 'myContacts');
}

/**
 * Parse birthday from Google Contacts CSV.
 * Formats: "YYYY-MM-DD", "--MM-DD" (unknown year), or empty.
 */
function parseBirthday(birthday: string | undefined): string | undefined {
  if (!birthday || birthday.trim() === '') return undefined;
  const trimmed = birthday.trim();
  // Unknown year format: --MM-DD -> use 1900 as placeholder
  if (trimmed.startsWith('--')) {
    return `1900${trimmed.slice(1)}`;
  }
  // Validate YYYY-MM-DD format
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

/**
 * Parse email, taking only the first if multiple are separated by " ::: ".
 */
function parseEmail(email: string | undefined): string | undefined {
  if (!email || email.trim() === '') return undefined;
  const first = email.split(' ::: ')[0].trim();
  return first || undefined;
}

function parseCSVRow(row: Record<string, string>, index: number): ParsedContact | null {
  const firstname = (row['First Name'] || '').trim();
  if (!firstname) return null;

  return {
    _rowIndex: index,
    _selected: true,
    firstname,
    lastname: (row['Last Name'] || '').trim() || undefined,
    title: (row['Organization Title'] || '').trim() || undefined,
    company: (row['Organization Name'] || '').trim() || undefined,
    email: parseEmail(row['E-mail 1 - Value']),
    birthday: parseBirthday(row['Birthday']),
    tag_names: parseLabels(row['Labels']),
    photo_url: (row['Photo'] || '').trim() || undefined,
  };
}

type ImportStep = 'upload' | 'preview' | 'importing' | 'done';

interface ImportResult {
  imported: number;
  failed: number;
  photos_queued: number;
  tags_created: string[];
  errors?: string[];
}

export default function ImportContactsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<ImportStep>('upload');
  const [contacts, setContacts] = useState<ParsedContact[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);

  const selectedCount = useMemo(
    () => contacts.filter((c) => c._selected).length,
    [contacts],
  );
  const allSelected = contacts.length > 0 && selectedCount === contacts.length;

  function handleFileSelect(file: File) {
    setParseError(null);

    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        if (results.errors.length > 0) {
          setParseError(`CSV parse error: ${results.errors[0].message}`);
          return;
        }

        // Check for required Google Contacts columns
        const headers = results.meta.fields || [];
        if (!headers.includes('First Name')) {
          setParseError('This does not appear to be a Google Contacts CSV export. Missing "First Name" column.');
          return;
        }

        const parsed: ParsedContact[] = [];
        for (let i = 0; i < results.data.length; i++) {
          const contact = parseCSVRow(results.data[i], i);
          if (contact) {
            parsed.push(contact);
          }
        }

        if (parsed.length === 0) {
          setParseError('No contacts with a first name found in the CSV file.');
          return;
        }

        setContacts(parsed);
        setStep('preview');
      },
      error: (err) => {
        setParseError(`Failed to read CSV file: ${err.message}`);
      },
    });
  }

  function toggleAll() {
    const newSelected = !allSelected;
    setContacts((prev) => prev.map((c) => ({ ...c, _selected: newSelected })));
  }

  function toggleContact(rowIndex: number) {
    setContacts((prev) =>
      prev.map((c) => (c._rowIndex === rowIndex ? { ...c, _selected: !c._selected } : c)),
    );
  }

  async function handleImport() {
    const selected = contacts.filter((c) => c._selected);
    if (selected.length === 0) {
      showSnackbar({ message: 'No contacts selected' });
      return;
    }

    setStep('importing');

    try {
      // Strip internal fields before sending
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const payload = selected.map(({ _rowIndex, _selected, ...rest }) => rest);
      const response = await contactApi.importContacts({ contacts: payload });
      setResult(response);
      setStep('done');

      // Invalidate contacts cache so the list refreshes
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      queryClient.invalidateQueries({ queryKey: ['tags'] });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Import failed';
      showSnackbar({ message, type: 'error' });
      setStep('preview');
    }
  }

  return (
    <Layout>
      <AppBar
        title="Import Contacts"
        showBack
        onBack={() => navigate('/contacts')}
      />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
        {/* Step 1: Upload */}
        {step === 'upload' && (
          <div className="flex flex-col items-center gap-6 py-8">
            <EmptyState
              icon={<UploadIcon />}
              title="Import Google Contacts"
              description="Select a CSV file exported from Google Contacts to import your contacts into Robodex."
            />

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileSelect(file);
              }}
            />

            <Button
              variant="filled"
              onClick={() => fileInputRef.current?.click()}
            >
              Select CSV File
            </Button>

            {parseError && (
              <Card variant="filled" className="w-full max-w-md bg-error-container">
                <CardContent>
                  <p className="text-on-error-container text-sm">{parseError}</p>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* Step 2: Preview */}
        {step === 'preview' && (
          <div className="flex flex-col gap-4">
            {/* Toolbar */}
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 cursor-pointer text-sm text-on-surface">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                    className="w-4 h-4 rounded accent-primary"
                  />
                  Select all ({contacts.length})
                </label>
                <span className="text-sm text-on-surface-variant">
                  {selectedCount} selected
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="text" onClick={() => { setStep('upload'); setContacts([]); }}>
                  Cancel
                </Button>
                <Button
                  variant="filled"
                  onClick={handleImport}
                  disabled={selectedCount === 0}
                >
                  Import {selectedCount} Contact{selectedCount !== 1 ? 's' : ''}
                </Button>
              </div>
            </div>

            {/* Contact list */}
            <Card variant="filled" elevation={0} className="divide-y divide-outline-variant/50 overflow-hidden">
              {contacts.map((contact) => (
                <label
                  key={contact._rowIndex}
                  className={`flex items-center gap-3 p-3 cursor-pointer transition-colors ${
                    contact._selected ? 'bg-primary-container/30' : 'hover:bg-on-surface/4'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={contact._selected}
                    onChange={() => toggleContact(contact._rowIndex)}
                    className="w-4 h-4 rounded accent-primary flex-shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm text-on-surface truncate">
                        {contact.firstname} {contact.lastname || ''}
                      </span>
                      {contact.company && (
                        <span className="text-xs text-on-surface-variant truncate hidden sm:inline">
                          {contact.company}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-on-surface-variant">
                      {contact.title && <span className="truncate">{contact.title}</span>}
                      {contact.email && <span className="truncate">{contact.email}</span>}
                    </div>
                  </div>
                  <div className="hidden sm:flex gap-1 flex-shrink-0 flex-wrap justify-end max-w-48">
                    {contact.tag_names?.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="text-[10px] px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container"
                      >
                        {tag}
                      </span>
                    ))}
                    {(contact.tag_names?.length || 0) > 3 && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-surface-container-highest text-on-surface-variant">
                        +{(contact.tag_names?.length || 0) - 3}
                      </span>
                    )}
                  </div>
                </label>
              ))}
            </Card>

            {/* Bottom action bar (mobile) */}
            <div className="sticky bottom-20 lg:bottom-4 flex justify-end gap-2 pt-2">
              <Button
                variant="filled"
                onClick={handleImport}
                disabled={selectedCount === 0}
              >
                Import {selectedCount} Contact{selectedCount !== 1 ? 's' : ''}
              </Button>
            </div>
          </div>
        )}

        {/* Step 3: Importing */}
        {step === 'importing' && (
          <div className="flex flex-col items-center gap-4 py-16">
            <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            <p className="text-on-surface-variant text-sm">
              Importing {selectedCount} contact{selectedCount !== 1 ? 's' : ''}...
            </p>
          </div>
        )}

        {/* Step 4: Done */}
        {step === 'done' && result && (
          <div className="flex flex-col items-center gap-6 py-8">
            <div className="w-16 h-16 rounded-full bg-primary-container flex items-center justify-center">
              <CheckIcon className="text-on-primary-container" size={32} />
            </div>

            <div className="text-center">
              <h2 className="text-xl font-medium text-on-surface mb-2">Import Complete</h2>
              <p className="text-on-surface-variant text-sm">
                Successfully imported {result.imported} contact{result.imported !== 1 ? 's' : ''}
                {result.failed > 0 && `, ${result.failed} failed`}.
              </p>
              {result.photos_queued > 0 && (
                <p className="text-on-surface-variant text-sm mt-1">
                  {result.photos_queued} photo{result.photos_queued !== 1 ? 's' : ''} are being downloaded in the background.
                </p>
              )}
            </div>

            {result.tags_created.length > 0 && (
              <Card variant="filled" className="w-full max-w-md">
                <CardContent>
                  <p className="text-sm font-medium text-on-surface mb-2">
                    {result.tags_created.length} new tag{result.tags_created.length !== 1 ? 's' : ''} created:
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {result.tags_created.map((tag) => (
                      <span
                        key={tag}
                        className="text-xs px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {result.errors && result.errors.length > 0 && (
              <Card variant="filled" className="w-full max-w-md bg-error-container">
                <CardContent>
                  <p className="text-sm font-medium text-on-error-container mb-2">Errors:</p>
                  <ul className="text-xs text-on-error-container space-y-1">
                    {result.errors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}

            <div className="flex gap-3">
              <Button variant="outlined" onClick={() => navigate('/contacts')}>
                View Contacts
              </Button>
              <Button
                variant="filled"
                onClick={() => {
                  setStep('upload');
                  setContacts([]);
                  setResult(null);
                }}
              >
                Import More
              </Button>
            </div>
          </div>
        )}
      </main>
    </Layout>
  );
}
