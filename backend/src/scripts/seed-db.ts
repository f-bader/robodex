#!/usr/bin/env node
import Database from 'better-sqlite3';
import path from 'path';

// ---------------------------------------------------------------------------
// Original cyberpunk demo contacts (50+)
// ---------------------------------------------------------------------------
interface SeedContact {
  firstname: string;
  lastname?: string;
  title?: string;
  company?: string;
  email?: string;
  twitter?: string;
  linkedin?: string;
  birthday?: string;
  contact_frequency?: number;
  last_contact?: string;
}

const contacts: SeedContact[] = [
  { firstname: 'Taiken', lastname: 'Kovar', title: 'Wayfinder', company: 'Citadel', email: 'taiken.kovar@wayfinders.net', twitter: '@last_wayfinder', birthday: '2100-03-15', contact_frequency: 7 },
  { firstname: 'Laurent', lastname: 'Bancross', title: 'Highborn Patriarch', company: 'Bancross Holdings', email: 'laurent@bancross.corp', linkedin: 'laurentbancross', birthday: '1952-11-20', contact_frequency: 30 },
  { firstname: 'Mira', lastname: 'Bancross', title: 'Social Strategist', company: 'Bancross Holdings', email: 'mira@bancross.corp', birthday: '1968-06-10', contact_frequency: 30 },
  { firstname: 'Kira', lastname: 'Ortev', title: 'Lieutenant', company: 'Glass City Marshal Service', email: 'k.ortev@gcms.gov', twitter: '@ortev_gcms', birthday: '2126-09-03', contact_frequency: 7 },
  { firstname: 'Kaelis', lastname: 'Faulk', title: 'Dissident Organizer', company: 'Drift Collective', email: 'kaelis@driftnet.org', birthday: '2060-01-01', contact_frequency: 90 },
  { firstname: 'Vernon', lastname: 'Ellik', title: 'Former Operative', company: 'Independent', email: 'vernon.ellik@mail.com', birthday: '2118-05-22', contact_frequency: 14 },
  { firstname: 'Ava', lastname: 'Ellik', title: 'Systems Researcher', company: 'Ellik Advisory', email: 'ava.ellik@mail.com', birthday: '2120-08-14', contact_frequency: 14 },
  { firstname: 'Liza', lastname: 'Ellik', title: 'Student', company: 'Glass City University', email: 'liza.ellik@gcu.edu', birthday: '2140-12-01', contact_frequency: 30 },
  { firstname: 'Raelin', lastname: 'Kawara', title: 'Crime Broker', company: 'Halo Spire', email: 'raelin@halospire.com', linkedin: 'raelinkawara', birthday: '2102-07-19', contact_frequency: 90 },
  { firstname: 'Quill', title: 'AI Hotel Manager', company: 'The Rook Hotel', email: 'quill@rookhotel.ai', twitter: '@therookhotel', contact_frequency: 7 },
  { firstname: 'Drell', title: 'Bounty Runner', company: 'Freelance', email: 'drell@bounty.net', contact_frequency: 30 },
  { firstname: 'Dimitr', lastname: 'Kadev', title: 'Mercenary', company: 'Kadev Security', email: 'dimitr@kadev.sec', birthday: '2105-02-28', contact_frequency: 90 },
  { firstname: 'Havoc', title: 'Arena Promoter', company: 'Riot Dome', email: 'havoc@riotdome.com', contact_frequency: 90 },
  { firstname: 'Jarek', title: 'Citadel Operative', company: 'Citadel', email: 'jarek@citadel.mil', contact_frequency: 30 },
  { firstname: 'Hideki', lastname: 'Tanaro', title: 'Syndicate Boss', company: 'Tanaro Syndicate', email: 'hideki@tanaro.org', birthday: '1980-04-15', contact_frequency: 90 },
  { firstname: 'Danika', lastname: 'Harrow', title: 'Governor', company: 'Charter Administration', email: 'danika.harrow@charter.gov', linkedin: 'danikaharrow', birthday: '2100-10-08', contact_frequency: 30 },
  { firstname: 'Konrad', lastname: 'Harrow', title: 'Founder', company: 'Halcyon Reach', email: 'konrad@halcyonreach.com', birthday: '2020-03-30', contact_frequency: 365 },
  { firstname: 'Unit', lastname: '301', title: 'Archaeologist', company: 'Charter Ruins Bureau', email: 'unit301@crb.gov', contact_frequency: 30 },
  { firstname: 'Myra', title: 'Clone Specialist', company: 'Synaptech', email: 'myra@synaptech.com', contact_frequency: 30 },
  { firstname: 'Samir', lastname: 'Abboud', title: 'Detective', company: 'Glass City Marshal Service', email: 's.abboud@gcms.gov', birthday: '2128-01-17', contact_frequency: 14 },
  { firstname: 'Oumou', lastname: 'Prescott', title: 'Attorney', company: 'Prescott & Vale', email: 'o.prescott@prescottvale.com', linkedin: 'oumooprescott', birthday: '2110-07-22', contact_frequency: 30 },
  { firstname: 'Isaac', lastname: 'Carrera', title: 'Commander', company: 'Charter Security', email: 'i.carrera@charter.mil', birthday: '2080-11-05', contact_frequency: 90 },
  { firstname: 'Nadia', lastname: 'Makita', title: 'Bioshell Designer', company: 'Synaptech', email: 'n.makita@synaptech.com', birthday: '2115-04-12', contact_frequency: 30 },
  { firstname: 'Yuken', lastname: 'Kovar', title: 'Elder Brother', company: 'Citadel', email: 'yuken.kovar@citadel.mil', birthday: '2098-08-09', contact_frequency: 90 },
  { firstname: 'Ivo', title: 'Intrusion Broker', company: 'Undernet Collective', email: 'ivo@darkgrid.onion', twitter: '@ivo_null', contact_frequency: 14 },
  { firstname: 'Mica', title: 'Organic Repair Specialist', company: 'Glass City Clinic', email: 'mica@odspec.com', contact_frequency: 30 },
  { firstname: 'Hemi', title: 'AI Concierge', company: 'Resort Logic', email: 'hemi@resortlogic.ai', contact_frequency: 30 },
  { firstname: 'Leung', title: 'Syndicate Enforcer', company: 'Wei Clinic Circle', email: 'leung@weiclinic.com', contact_frequency: 90 },
  { firstname: 'Oshima', title: 'Interrogation Specialist', company: 'Citadel', email: 'oshima@citadel.mil', contact_frequency: 90 },
  { firstname: 'Rei', title: 'Shell Broker', company: 'Grey Market Exchange', email: 'rei@shellexchange.net', contact_frequency: 30 },
  { firstname: 'Tanaka', title: 'Charter Agent', company: 'Union Charter', email: 'tanaka@unioncharter.gov', contact_frequency: 30 },
  { firstname: 'Vera', lastname: 'Vida', title: 'Wayfinder Trainer', company: 'Drift Collective', email: 'vera.vida@wayfinders.net', birthday: '2070-02-14', contact_frequency: 14 },
  { firstname: 'Jalen', lastname: 'DeSoto', title: 'Wayfinder', company: 'Drift Collective', email: 'jalen.desoto@wayfinders.net', birthday: '2095-06-30', contact_frequency: 30 },
  { firstname: 'Semaire', title: 'Ritualist Hacker', company: 'New Hoodoo Net', email: 'semaire@newhoodoo.org', contact_frequency: 90 },
  { firstname: 'Dima', lastname: 'Kadev', title: 'Shell Dealer', company: 'Shadow Market Ops', email: 'dima.kadev@shadowmarket.net', contact_frequency: 90 },
  { firstname: 'Ivan', lastname: 'Kemp', title: 'Security Consultant', company: 'Kemp Security LLC', email: 'ivan@kempsec.com', birthday: '2112-09-25', contact_frequency: 30 },
  { firstname: 'Marta', lastname: 'Ortez', title: 'Retired Officer', company: 'Glass City Marshal Service', email: 'm.ortez@gcms.gov', birthday: '2098-03-17', contact_frequency: 30 },
  { firstname: 'Elian', lastname: 'Riker', title: 'Detective (On Ice)', company: 'Glass City Marshal Service', email: 'e.riker@gcms.gov', birthday: '2120-11-11', contact_frequency: 365 },
  { firstname: 'Priya', lastname: 'Singh', title: 'Neural Mapper', company: 'Synaptech', email: 'p.singh@synaptech.com', birthday: '2118-01-09', contact_frequency: 14 },
  { firstname: 'Colton', lastname: 'Briggs', title: 'Charter Officer', company: 'Union Charter', email: 'c.briggs@unioncharter.gov', birthday: '2105-07-04', contact_frequency: 30 },
  { firstname: 'Sun', lastname: 'Wai', title: 'Weapons Engineer', company: 'Khumalo Systems', email: 'sun.wai@khumalo.com', birthday: '2110-08-18', contact_frequency: 30 },
  { firstname: 'Anil', lastname: 'Sharda', title: 'Relay Technician', company: 'Synaptech', email: 'a.sharda@synaptech.com', birthday: '2122-12-05', contact_frequency: 14 },
  { firstname: 'Keiko', lastname: 'Hasegawa', title: 'Memory Core Analyst', company: 'Glass City Forensics Lab', email: 'k.hasegawa@gcfl.gov', birthday: '2125-05-20', contact_frequency: 14 },
  { firstname: 'Marco', lastname: 'Vasquez', title: 'Arms Dealer', company: 'Vasquez Armory', email: 'marco@vasquezarms.com', birthday: '2108-10-31', contact_frequency: 90 },
  { firstname: 'Dolores', lastname: 'Cruz', title: 'Reshelling Counselor', company: 'Glass City Health Services', email: 'd.cruz@gchs.gov', birthday: '2115-04-02', contact_frequency: 30 },
  { firstname: 'Rashid', lastname: 'Johal', title: 'Virtual Architect', company: 'Construct Labs', email: 'r.johal@constructlabs.com', birthday: '2113-06-21', contact_frequency: 14 },
  { firstname: 'Yuri', lastname: 'Graznik', title: 'Memory Recovery Specialist', company: 'Freelance', email: 'yuri.graznik@mail.com', birthday: '2107-03-08', contact_frequency: 30 },
  { firstname: 'Elena', lastname: 'Soseki', title: 'Journalist', company: 'Glass City Herald', email: 'e.soseki@gcherald.com', twitter: '@elenasoseki', birthday: '2119-09-14', contact_frequency: 14 },
  { firstname: 'Xander', lastname: 'Liu', title: 'Highborn Bodyguard', company: 'Bancross Holdings', email: 'x.liu@bancross.corp', birthday: '2116-02-28', contact_frequency: 30 },
  { firstname: 'Natsume', lastname: 'Okafor', title: 'Cybernetics Surgeon', company: 'Glass City Med Center', email: 'n.okafor@gcmc.org', birthday: '2111-07-07', contact_frequency: 30 },
  { firstname: 'Felix', lastname: 'Morrow', title: 'Data Broker', company: 'Morrow Information Services', email: 'felix@morrowinfo.com', twitter: '@felixmorrow', birthday: '2109-12-25', contact_frequency: 14 },
  { firstname: 'Cassandra', lastname: 'Wen', title: 'Neurochem Specialist', company: 'Khumalo Biotech', email: 'c.wen@khumalobio.com', birthday: '2117-10-16', contact_frequency: 30 },
  { firstname: 'Grigori', lastname: 'Novak', title: 'Memory Core Smuggler', company: 'Independent', email: 'grigori@darkgrid.net', birthday: '2103-08-03', contact_frequency: 90 },
];

// ---------------------------------------------------------------------------
// Original cybersecurity-flavored events (15, no duplicates)
// ---------------------------------------------------------------------------
interface SeedEvent {
  name: string;
  event_date: string;
  end_date?: string;
  description: string;
  location: string;
  city: string;
  country: string;
}

const events: SeedEvent[] = [
  {
    name: 'Null Sector Summit 2026',
    event_date: '2026-08-06',
    end_date: '2026-08-09',
    description: 'Large-scale offensive security gathering with workshops, labs, and a city-wide capture-the-flag circuit.',
    location: 'South Basin Expo Hall',
    city: 'Las Vegas',
    country: 'USA',
  },
  {
    name: 'Black Ice Summit 2026',
    event_date: '2026-08-01',
    end_date: '2026-08-06',
    description: 'Premium security event focused on advanced training tracks and research-heavy briefings.',
    location: 'Obsidian Bay Conference Hall',
    city: 'Las Vegas',
    country: 'USA',
  },
  {
    name: 'CipherState Expo 2026',
    event_date: '2026-04-27',
    end_date: '2026-04-30',
    description: 'Enterprise security expo with strategy keynotes, practitioner tracks, and vendor showcases.',
    location: 'Harborlight Center',
    city: 'San Francisco',
    country: 'USA',
  },
  {
    name: 'Signal Chaos Congress 2026',
    event_date: '2026-12-27',
    end_date: '2026-12-30',
    description: 'Annual hacker gathering centered on protocol abuse, privacy tooling, and hands-on hardware mischief.',
    location: 'North Port Congress Hall',
    city: 'Hamburg',
    country: 'Germany',
  },
  {
    name: 'ShellCon East 2026',
    event_date: '2026-03-13',
    end_date: '2026-03-15',
    description: 'East coast hacker convention focused on reverse engineering, exploit chains, and defensive tradecraft.',
    location: 'Capital Meridian Hotel',
    city: 'Washington DC',
    country: 'USA',
  },
  {
    name: 'Sideband Bay 2026',
    event_date: '2026-04-25',
    end_date: '2026-04-26',
    description: 'Community-run conference built around hallway tracks, practical demos, and volunteer-led workshops.',
    location: 'City View Pavilion',
    city: 'San Francisco',
    country: 'USA',
  },
  {
    name: 'VectorSec West 2026',
    event_date: '2026-05-11',
    end_date: '2026-05-13',
    description: 'Applied security conference featuring a flagship exploit contest and deep-dive research talks.',
    location: 'Harborline Convention Suites',
    city: 'Vancouver',
    country: 'Canada',
  },
  {
    name: 'HexBox Amsterdam 2026',
    event_date: '2026-06-08',
    end_date: '2026-06-12',
    description: 'Technical conference with intensive training days and late-night research sessions.',
    location: 'Canal Exchange Hall',
    city: 'Amsterdam',
    country: 'Netherlands',
  },
  {
    name: 'Adversary Days 2026',
    event_date: '2026-02-13',
    end_date: '2026-02-14',
    description: 'International event focused on offensive security, exploit development, and post-exploitation workflow design.',
    location: 'Eastline Congress Hub',
    city: 'Berlin',
    country: 'Germany',
  },
  {
    name: 'GridGuard 2026',
    event_date: '2026-10-08',
    end_date: '2026-10-09',
    description: 'Midwest infosec convention with practical talks, maker demos, workshops, and a weekend CTF.',
    location: 'Riverfront Convention Center',
    city: 'Grand Rapids',
    country: 'USA',
  },
  {
    name: 'Frontier Hackcamp 2026',
    event_date: '2026-10-21',
    end_date: '2026-10-23',
    description: 'Security camp blending small-town atmosphere with high-end training and offensive research talks.',
    location: 'Frontier Ridge Lodge',
    city: 'Deadwood',
    country: 'USA',
  },
  {
    name: 'Sentinel Summit 2026',
    event_date: '2026-06-22',
    end_date: '2026-06-26',
    description: 'International conference with in-depth sessions on attack paths, defense engineering, and response playbooks.',
    location: 'Heidelberg Innovation Forum',
    city: 'Heidelberg',
    country: 'Germany',
  },
  {
    name: 'ReForge Montreal 2026',
    event_date: '2026-06-05',
    end_date: '2026-06-07',
    description: 'Boutique conference dedicated to reverse engineering, program analysis, and exploit refinement.',
    location: 'Montreal Exchange Center',
    city: 'Montreal',
    country: 'Canada',
  },
  {
    name: 'ZeroTrace Goa 2026',
    event_date: '2026-09-18',
    end_date: '2026-09-19',
    description: 'International security conference for sharing emerging attack vectors, tooling, and threat intel.',
    location: 'Coastal Meridian Resort',
    city: 'Goa',
    country: 'India',
  },
  {
    name: 'Hardline Device Lab 2026',
    event_date: '2026-11-05',
    end_date: '2026-11-06',
    description: 'Hardware-focused security event covering embedded systems, firmware analysis, and IoT attack surfaces.',
    location: 'West Dock Assembly Hall',
    city: 'The Hague',
    country: 'Netherlands',
  },
];

// ---------------------------------------------------------------------------
// Tags and attributes
// ---------------------------------------------------------------------------
const tags = [
  { name: 'Wayfinder', color: '#7C3AED' },
  { name: 'Highborn', color: '#F59E0B' },
  { name: 'Citadel', color: '#EF4444' },
  { name: 'Law Enforcement', color: '#3B82F6' },
  { name: 'Criminal', color: '#6B7280' },
  { name: 'AI Entity', color: '#10B981' },
  { name: 'Synaptech', color: '#EC4899' },
  { name: 'Drift', color: '#8B5CF6' },
  { name: 'Charter', color: '#F97316' },
  { name: 'Freelancer', color: '#14B8A6' },
  { name: 'Speaker', color: '#06B6D4' },
  { name: 'Researcher', color: '#84CC16' },
];

const attributes = [
  'Enhanced Neurochem',
  'Combat Chassis',
  'Simspace Specialist',
  'Memory Core Certified',
  'Diplomatic Clearance',
  'Multi-Body Licensed',
  'Relaycast Rated',
  'Weapons Permit',
];

// Tag assignments: contact index -> tag indices
const tagAssignments: Record<number, number[]> = {
  0: [0, 7],        // Kovar: Wayfinder, Drift
  1: [1],           // Bancross: Highborn
  2: [1],           // Mira: Highborn
  3: [3],           // Ortev: Law Enforcement
  4: [0, 7],        // Kaelis: Wayfinder, Drift
  5: [9],           // Vernon: Freelancer
  6: [11],          // Ava: Researcher
  8: [4],           // Raelin: Criminal
  9: [5],           // Quill: AI
  10: [9, 4],       // Drell: Freelancer, Criminal
  11: [4, 2],       // Kadev: Criminal, Citadel
  13: [2],          // Jarek: Citadel
  14: [4],          // Tanaro: Criminal
  15: [8],          // Danika: Charter
  16: [1, 8],       // Konrad: Highborn, Charter
  17: [8],          // Unit 301: Charter
  18: [6],          // Myra: Synaptech
  19: [3],          // Abboud: Law Enforcement
  20: [9],          // Prescott: Freelancer
  21: [2, 8],       // Carrera: Citadel, Charter
  22: [6],          // Makita: Synaptech
  23: [0, 2],       // Yuken: Wayfinder, Citadel
  24: [4, 9],       // Ivo: Criminal, Freelancer
  26: [5],          // Hemi: AI
  28: [2],          // Oshima: Citadel
  30: [8],          // Tanaka: Charter
  31: [0, 7],       // Vida: Wayfinder, Drift
  32: [0, 7],       // DeSoto: Wayfinder, Drift
  37: [3],          // Riker: Law Enforcement
  38: [6, 11],      // Singh: Synaptech, Researcher
  41: [6],          // Sharda: Synaptech
  42: [3, 11],      // Hasegawa: Law Enforcement, Researcher
  47: [10, 11],     // Soseki: Speaker, Researcher
  50: [11],         // Morrow: Researcher
  52: [4],          // Novak: Criminal
};

// Attribute assignments: contact index -> attribute indices
const attributeAssignments: Record<number, number[]> = {
  0: [0, 1, 6],      // Kovar
  3: [1, 7],         // Ortev
  4: [0, 6],         // Kaelis
  5: [1],            // Vernon
  9: [2],            // Quill
  11: [1, 7],        // Kadev
  13: [0, 1],        // Jarek
  21: [0, 1, 7],     // Carrera
  22: [3, 5],        // Makita
  23: [0, 1],        // Yuken
  24: [2],           // Ivo
  28: [0, 1],        // Oshima
  31: [0, 6],        // Vida
  38: [3],           // Singh
  41: [3],           // Sharda
  42: [3],           // Hasegawa
  45: [2, 3],        // Johal
};

// ---------------------------------------------------------------------------
// Note templates (varied cybersecurity / original cyberpunk themed)
// ---------------------------------------------------------------------------
const noteTemplates = [
  'Discussed memory-core encryption gaps at the last meetup. Needs follow-up on quantum-resistant algorithms.',
  'Shared insights on long-haul mindcast interception techniques. Concerned about relaycast security.',
  'Recommended investigating the new zero-day affecting Synaptech reshelling terminals.',
  'Met at the hotel lobby. Talked about recent memory-core theft incidents in Glass City.',
  'Provided useful contacts in the Charter intelligence network for our threat assessment.',
  'Mentioned a new exploit targeting virtual interrogation suites. Could affect our construct defenses.',
  'Has been working on improved biometric authentication for bioshell verification systems.',
  'Shared a whitepaper on post-quantum cryptography for memory-core data protection.',
  'Briefed on the latest malware targeting AI hospitality systems. Quill should be informed.',
  'Discussed the ethics of permanent lockout as a security countermeasure. Strong opinions on both sides.',
  'Flagged suspicious network activity around Halo Spire. May be tied to illegal shell trafficking.',
  'Working on a vulnerability assessment of Glass City evidence-vault storage systems.',
  'Offered to present at the next conference on social engineering techniques targeting highborn enclaves.',
  'Mentioned that Citadel has been deploying new surveillance tech. Needs investigation.',
  'Provided intel on syndicate-linked cyberattacks against Charter supply chains.',
  'Developing a new intrusion detection system specifically for relaycast stations.',
  'Shared research on side-channel attacks against memory-core backup facilities.',
  'Met for coffee. Discussed the implications of the new Union Charter cybersecurity directive.',
  'Has concerns about the security of cross-orbit mindcast transmissions. Valid threat model.',
  'Reviewed their penetration test report on Synaptech\'s customer portal. Several critical findings.',
  'Working on forensic analysis tools for corrupted memory-core data recovery.',
  'Discussed the growing threat of deepfake bioshells and identity verification challenges.',
  'Provided a demo of their new memory-core two-factor authentication prototype.',
  'Shared threat intelligence about a new ransomware variant targeting reshell clinics.',
  'Talked about implementing zero-trust architecture for highborn compound security systems.',
  'Recommended attending their workshop on reverse-engineering Wayfinder combat prediction software.',
  'Discussed supply chain attacks targeting memory-core manufacturing facilities.',
  'Has been tracking a threat actor group linked to illegal virtual detention environments.',
  'Shared findings from their audit of the Glass City judicial system\'s evidence chain.',
  'Working on a proposal for standardized encryption of mindcast transmissions across the belt.',
  'Mentioned the need for better incident response procedures for memory-core tampering cases.',
  'Provided analysis of the Grayline worm and its potential weaponization against backup arrays.',
  'Discussed red-team exercises simulating Drift-style infrastructure attacks.',
  'Interested in collaborating on a paper about privacy implications of memory-core surveillance.',
  'Flagged a phishing campaign targeting Synaptech staff using fake reshell appointment links.',
  'Shared an exploit chain affecting Khumalo military-grade neurochem implants.',
  'Working on improving the security of AI personality constructs against data-poisoning attacks.',
  'Discussed the legal and ethical framework for offensive cyber operations in shell-jacking cases.',
  'Provided data on the increasing frequency of virtual construct breakouts in detention facilities.',
  'Developing countermeasures against relaycast man-in-the-middle attacks.',
  'Reviewed the security architecture for Halcyon Reach\'s orbital defense network.',
  'Met at a conference mixer. Exchanged views on the future of digital consciousness security.',
  'Shared concerns about backdoors in commercial memory-core firmware.',
  'Interested in contributing to our open-source core-integrity verification tool.',
  'Discussed the potential for quantum computing to break current memory-core encryption standards.',
  'Has a new technique for detecting cloned memory-cores using behavioral biometrics.',
];

// ---------------------------------------------------------------------------
// Helper: random int in [min, max]
// ---------------------------------------------------------------------------
function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomDate(startYear: number, endYear: number): string {
  const year = randInt(startYear, endYear);
  const month = String(randInt(1, 12)).padStart(2, '0');
  const day = String(randInt(1, 28)).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// ---------------------------------------------------------------------------
// Exportable seed function
// ---------------------------------------------------------------------------

/**
 * Seed the database with original cyberpunk demo data.
 * Can be called programmatically (e.g. from demo bootstrap) or via the
 * standalone script wrapper below.
 */
export function seedDatabase(db: Database.Database, userId: number): void {
  const seed = db.transaction(() => {
    // --- Tags ---
    const insertTag = db.prepare('INSERT INTO tags (user_id, name, color) VALUES (?, ?, ?)');
    const tagIds: number[] = [];
    for (const tag of tags) {
      const existing = db.prepare('SELECT id FROM tags WHERE user_id = ? AND name = ?').get(userId, tag.name) as { id: number } | undefined;
      if (existing) {
        tagIds.push(existing.id);
      } else {
        const info = insertTag.run(userId, tag.name, tag.color);
        tagIds.push(Number(info.lastInsertRowid));
      }
    }
    console.log(`  Created ${tagIds.length} tags`);

    // --- Attributes ---
    const insertAttr = db.prepare('INSERT INTO personal_attributes (user_id, name) VALUES (?, ?)');
    const attrIds: number[] = [];
    for (const attr of attributes) {
      const existing = db.prepare('SELECT id FROM personal_attributes WHERE user_id = ? AND name = ?').get(userId, attr) as { id: number } | undefined;
      if (existing) {
        attrIds.push(existing.id);
      } else {
        const info = insertAttr.run(userId, attr);
        attrIds.push(Number(info.lastInsertRowid));
      }
    }
    console.log(`  Created ${attrIds.length} attributes`);

    // --- Contacts ---
    const insertContact = db.prepare(`
      INSERT INTO contacts (user_id, firstname, lastname, title, company, email, twitter, linkedin, birthday, contact_frequency, last_contact, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `);
    const contactIds: number[] = [];
    for (const c of contacts) {
      const lastContact = c.last_contact || randomDate(2025, 2026);
      const info = insertContact.run(
        userId,
        c.firstname,
        c.lastname || null,
        c.title || null,
        c.company || null,
        c.email || null,
        c.twitter || null,
        c.linkedin || null,
        c.birthday || null,
        c.contact_frequency || null,
        lastContact,
      );
      contactIds.push(Number(info.lastInsertRowid));
    }
    console.log(`  Created ${contactIds.length} contacts`);

    // --- Tag assignments ---
    const insertContactTag = db.prepare('INSERT OR IGNORE INTO contact_tags (contact_id, tag_id) VALUES (?, ?)');
    let tagAssignCount = 0;
    for (const [contactIdx, tagIdxs] of Object.entries(tagAssignments)) {
      const contactId = contactIds[parseInt(contactIdx)];
      if (!contactId) continue;
      for (const tagIdx of tagIdxs) {
        if (tagIds[tagIdx]) {
          insertContactTag.run(contactId, tagIds[tagIdx]);
          tagAssignCount++;
        }
      }
    }
    console.log(`  Assigned ${tagAssignCount} tags to contacts`);

    // --- Attribute assignments ---
    const insertContactAttr = db.prepare('INSERT OR IGNORE INTO contact_attributes (contact_id, attribute_id) VALUES (?, ?)');
    let attrAssignCount = 0;
    for (const [contactIdx, attrIdxs] of Object.entries(attributeAssignments)) {
      const contactId = contactIds[parseInt(contactIdx)];
      if (!contactId) continue;
      for (const attrIdx of attrIdxs) {
        if (attrIds[attrIdx]) {
          insertContactAttr.run(contactId, attrIds[attrIdx]);
          attrAssignCount++;
        }
      }
    }
    console.log(`  Assigned ${attrAssignCount} attributes to contacts`);

    // --- Notes (1-10 per contact) ---
    const insertNote = db.prepare(`
      INSERT INTO notes (contact_id, content, note_date, created_at, updated_at)
      VALUES (?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `);
    let noteCount = 0;
    const usedTemplates = new Set<number>();
    for (const contactId of contactIds) {
      const numNotes = randInt(1, 10);
      usedTemplates.clear();
      for (let i = 0; i < numNotes; i++) {
        let templateIdx: number;
        do {
          templateIdx = randInt(0, noteTemplates.length - 1);
        } while (usedTemplates.has(templateIdx) && usedTemplates.size < noteTemplates.length);
        usedTemplates.add(templateIdx);
        const noteDate = randomDate(2025, 2026);
        insertNote.run(contactId, noteTemplates[templateIdx], noteDate);
        noteCount++;
      }
    }
    console.log(`  Created ${noteCount} notes`);

    // --- Events ---
    const insertEvent = db.prepare(`
      INSERT INTO events (user_id, name, event_date, end_date, description, location, city, country, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `);
    const eventIds: number[] = [];
    for (const e of events) {
      const existing = db.prepare('SELECT id FROM events WHERE user_id = ? AND name = ?').get(userId, e.name) as { id: number } | undefined;
      if (existing) {
        eventIds.push(existing.id);
      } else {
        const info = insertEvent.run(
          userId,
          e.name,
          e.event_date,
          e.end_date || null,
          e.description,
          e.location,
          e.city,
          e.country,
        );
        eventIds.push(Number(info.lastInsertRowid));
      }
    }
    console.log(`  Created ${eventIds.length} events`);

    // --- Event-contact links (assign 5-15 contacts per event) ---
    const insertContactEvent = db.prepare('INSERT OR IGNORE INTO contact_events (contact_id, event_id, role) VALUES (?, ?, ?)');
    let linkCount = 0;
    for (const eventId of eventIds) {
      const numParticipants = randInt(5, 15);
      const shuffled = [...contactIds].sort(() => Math.random() - 0.5);
      const participants = shuffled.slice(0, numParticipants);
      for (let i = 0; i < participants.length; i++) {
        // First person is organizer, next 1-3 are speakers, rest are attendees/volunteers
        let role: string;
        if (i === 0) role = 'organizer';
        else if (i <= randInt(1, 3)) role = 'speaker';
        else role = pick(['attendee', 'volunteer']);
        insertContactEvent.run(participants[i], eventId, role);
        linkCount++;
      }
    }
    console.log(`  Linked ${linkCount} contact-event associations`);
  });

  seed();

  console.log(`\nSeed completed successfully!`);
  console.log(`  ${contacts.length} original cyberpunk demo contacts`);
  console.log(`  ${events.length} cybersecurity events`);
  console.log(`  ${tags.length} tags`);
  console.log(`  ${attributes.length} attributes`);
  console.log('  1-10 notes per contact');
  console.log('  5-15 participants per event');
}

// ---------------------------------------------------------------------------
// Standalone script entry point
// ---------------------------------------------------------------------------
// Only runs when executed directly (not when imported)
const isDirectExecution = require.main === module || process.argv[1]?.endsWith('seed-db.ts');

if (isDirectExecution) {
  try {
    if (process.env.NODE_ENV === 'production' && process.env.ALLOW_PRODUCTION_SEED !== 'true') {
      console.error('Refusing to seed a production database. Set ALLOW_PRODUCTION_SEED=true to override intentionally.');
      process.exit(1);
    }

    const dbPath = process.env.DATABASE_PATH || path.join(__dirname, '../../data/robodex.db');
    const db = new Database(dbPath);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');

    // Verify the DB has a user; seed requires at least one user
    const user = db.prepare('SELECT id FROM users LIMIT 1').get() as { id: number } | undefined;
    if (!user) {
      console.error('No user found in the database. Please run the app setup first (create account via /setup).');
      process.exit(1);
    }

    console.log(`Seeding database for user ID ${user.id}...`);
    seedDatabase(db, user.id);

    db.close();
  } catch (error) {
    console.error('Error seeding database:', error);
    process.exit(1);
  }
}
