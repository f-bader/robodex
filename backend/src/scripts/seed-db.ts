#!/usr/bin/env node
import Database from 'better-sqlite3';
import path from 'path';

// ---------------------------------------------------------------------------
// Altered Carbon universe characters (50+)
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
  { firstname: 'Takeshi', lastname: 'Kovacs', title: 'Envoy', company: 'CTAC', email: 'takeshi.kovacs@envoys.net', twitter: '@last_envoy', birthday: '2100-03-15', contact_frequency: 7 },
  { firstname: 'Laurens', lastname: 'Bancroft', title: 'Meth Patriarch', company: 'Bancroft Industries', email: 'laurens@bancroft.corp', linkedin: 'laurensbancroft', birthday: '1952-11-20', contact_frequency: 30 },
  { firstname: 'Miriam', lastname: 'Bancroft', title: 'Socialite', company: 'Bancroft Industries', email: 'miriam@bancroft.corp', birthday: '1968-06-10', contact_frequency: 30 },
  { firstname: 'Kristin', lastname: 'Ortega', title: 'Lieutenant', company: 'Bay City Police Department', email: 'k.ortega@bcpd.gov', twitter: '@ortega_bcpd', birthday: '2126-09-03', contact_frequency: 7 },
  { firstname: 'Quellcrist', lastname: 'Falconer', title: 'Revolutionary Leader', company: 'Quellist Movement', email: 'quell@uprising.org', birthday: '2060-01-01', contact_frequency: 90 },
  { firstname: 'Vernon', lastname: 'Elliot', title: 'Former Soldier', company: 'Independent', email: 'vernon.elliot@mail.com', birthday: '2118-05-22', contact_frequency: 14 },
  { firstname: 'Ava', lastname: 'Elliot', title: 'AI Researcher', company: 'Elliot Consulting', email: 'ava.elliot@mail.com', birthday: '2120-08-14', contact_frequency: 14 },
  { firstname: 'Lizzie', lastname: 'Elliot', title: 'Student', company: 'Bay City University', email: 'lizzie.elliot@bcu.edu', birthday: '2140-12-01', contact_frequency: 30 },
  { firstname: 'Reileen', lastname: 'Kawahara', title: 'Crime Lord', company: 'Head in the Clouds', email: 'reileen@hitc.com', linkedin: 'reileenkawahara', birthday: '2102-07-19', contact_frequency: 90 },
  { firstname: 'Poe', title: 'AI Hotel Manager', company: 'The Raven Hotel', email: 'poe@ravenhotel.ai', twitter: '@theravenhotel', contact_frequency: 7 },
  { firstname: 'Trepp', title: 'Bounty Hunter', company: 'Freelance', email: 'trepp@bounty.net', contact_frequency: 30 },
  { firstname: 'Dimitri', lastname: 'Kadmin', title: 'Mercenary', company: 'Kadmin Security', email: 'dimi@kadmin.sec', birthday: '2105-02-28', contact_frequency: 90 },
  { firstname: 'Carnage', title: 'Fight Promoter', company: 'Carnage Dome', email: 'carnage@fightdome.com', contact_frequency: 90 },
  { firstname: 'Jaeger', title: 'CTAC Operative', company: 'CTAC', email: 'jaeger@ctac.mil', contact_frequency: 30 },
  { firstname: 'Tanaseda', lastname: 'Hideki', title: 'Yakuza Boss', company: 'Tanaseda Syndicate', email: 'hideki@tanaseda.org', birthday: '1980-04-15', contact_frequency: 90 },
  { firstname: 'Danica', lastname: 'Harlan', title: 'Governor', company: 'Harlan World Government', email: 'danica.harlan@hwgov.org', linkedin: 'danicaharlan', birthday: '2100-10-08', contact_frequency: 30 },
  { firstname: 'Konrad', lastname: 'Harlan', title: 'Founder', company: "Harlan's World", email: 'konrad@harlansworld.com', birthday: '2020-03-30', contact_frequency: 365 },
  { firstname: 'Dig', lastname: '301', title: 'Archaeologue', company: 'Protectorate Archaeology Division', email: 'dig301@pad.gov', contact_frequency: 30 },
  { firstname: 'Myka', title: 'Clone Specialist', company: 'Psychasec', email: 'myka@psychasec.com', contact_frequency: 30 },
  { firstname: 'Samir', lastname: 'Abboud', title: 'Detective', company: 'Bay City Police Department', email: 's.abboud@bcpd.gov', birthday: '2128-01-17', contact_frequency: 14 },
  { firstname: 'Oumou', lastname: 'Prescott', title: 'Attorney', company: 'Prescott & Associates', email: 'o.prescott@prescottlaw.com', linkedin: 'oumooprescott', birthday: '2110-07-22', contact_frequency: 30 },
  { firstname: 'Isaac', lastname: 'Carrera', title: 'Commander', company: 'Protectorate Military', email: 'i.carrera@protectorate.mil', birthday: '2080-11-05', contact_frequency: 90 },
  { firstname: 'Nadia', lastname: 'Makita', title: 'Sleeve Designer', company: 'Psychasec', email: 'n.makita@psychasec.com', birthday: '2115-04-12', contact_frequency: 30 },
  { firstname: 'Yukito', lastname: 'Kovacs', title: 'Elder Brother', company: 'CTAC', email: 'yukito.kovacs@ctac.mil', birthday: '2098-08-09', contact_frequency: 90 },
  { firstname: 'Iffy', title: 'Hacker', company: 'Underground Network', email: 'iffy@darknet.onion', twitter: '@iffy_null', contact_frequency: 14 },
  { firstname: 'Mickey', title: 'Organic Damage Specialist', company: 'Bay City Clinic', email: 'mickey@odspec.com', contact_frequency: 30 },
  { firstname: 'Hemingway', title: 'AI Concierge', company: 'Hotel & Resort AI Services', email: 'hemingway@hotelai.com', contact_frequency: 30 },
  { firstname: 'Leung', title: 'Triad Enforcer', company: 'Wei Clinic Triad', email: 'leung@weiclinic.com', contact_frequency: 90 },
  { firstname: 'Oshima', title: 'Interrogation Specialist', company: 'CTAC', email: 'oshima@ctac.mil', contact_frequency: 90 },
  { firstname: 'Rei', title: 'Sleeve Broker', company: 'Underground Market', email: 'rei@sleevemarket.net', contact_frequency: 30 },
  { firstname: 'Tanaka', title: 'Protectorate Agent', company: 'UN Protectorate', email: 'tanaka@unprot.gov', contact_frequency: 30 },
  { firstname: 'Virginia', lastname: 'Vidaura', title: 'Envoy Trainer', company: 'Quellist Movement', email: 'vidaura@envoys.net', birthday: '2070-02-14', contact_frequency: 14 },
  { firstname: 'Jimmy', lastname: 'deSoto', title: 'Envoy', company: 'Quellist Movement', email: 'jimmy.desoto@envoys.net', birthday: '2095-06-30', contact_frequency: 30 },
  { firstname: 'Semetaire', title: 'Vodou Priest', company: 'New Hoodoo Network', email: 'semetaire@newhoodoo.org', contact_frequency: 90 },
  { firstname: 'Kadmin', lastname: 'Dimi', title: 'Sleeve Dealer', company: 'Black Market Ops', email: 'dimi.kadmin@blackmarket.net', contact_frequency: 90 },
  { firstname: 'Ivan', lastname: 'Kemp', title: 'Security Consultant', company: 'Kemp Security LLC', email: 'ivan@kempsec.com', birthday: '2112-09-25', contact_frequency: 30 },
  { firstname: 'Martha', lastname: 'Ortega', title: 'Retired Officer', company: 'Bay City Police Department', email: 'm.ortega@bcpd.gov', birthday: '2098-03-17', contact_frequency: 30 },
  { firstname: 'Elias', lastname: 'Ryker', title: 'Detective (On Ice)', company: 'Bay City Police Department', email: 'e.ryker@bcpd.gov', birthday: '2120-11-11', contact_frequency: 365 },
  { firstname: 'Priya', lastname: 'Singh', title: 'Neural Mapper', company: 'Psychasec', email: 'p.singh@psychasec.com', birthday: '2118-01-09', contact_frequency: 14 },
  { firstname: 'Colton', lastname: 'Briggs', title: 'Protectorate Officer', company: 'UN Protectorate', email: 'c.briggs@unprot.gov', birthday: '2105-07-04', contact_frequency: 30 },
  { firstname: 'Sun', lastname: 'Wai', title: 'Weapons Engineer', company: 'Khumalo Munitions', email: 'sun.wai@khumalo.com', birthday: '2110-08-18', contact_frequency: 30 },
  { firstname: 'Anil', lastname: 'Sharda', title: 'DHF Technician', company: 'Psychasec', email: 'a.sharda@psychasec.com', birthday: '2122-12-05', contact_frequency: 14 },
  { firstname: 'Keiko', lastname: 'Hasegawa', title: 'Cortical Stack Analyst', company: 'Bay City Forensics Lab', email: 'k.hasegawa@bcfl.gov', birthday: '2125-05-20', contact_frequency: 14 },
  { firstname: 'Marco', lastname: 'Vasquez', title: 'Arms Dealer', company: 'Vasquez Armory', email: 'marco@vasquezarms.com', birthday: '2108-10-31', contact_frequency: 90 },
  { firstname: 'Dolores', lastname: 'Cruz', title: 'Resleeving Counselor', company: 'Bay City Health Services', email: 'd.cruz@bchs.gov', birthday: '2115-04-02', contact_frequency: 30 },
  { firstname: 'Rashid', lastname: 'Johal', title: 'Virtual Architect', company: 'Construct Labs', email: 'r.johal@constructlabs.com', birthday: '2113-06-21', contact_frequency: 14 },
  { firstname: 'Yuri', lastname: 'Graznik', title: 'Stack Recovery Specialist', company: 'Freelance', email: 'yuri.graznik@mail.com', birthday: '2107-03-08', contact_frequency: 30 },
  { firstname: 'Elena', lastname: 'Soseki', title: 'Journalist', company: 'Bay City Herald', email: 'e.soseki@bcherald.com', twitter: '@elenasoseki', birthday: '2119-09-14', contact_frequency: 14 },
  { firstname: 'Xander', lastname: 'Liu', title: 'Meth Bodyguard', company: 'Bancroft Industries', email: 'x.liu@bancroft.corp', birthday: '2116-02-28', contact_frequency: 30 },
  { firstname: 'Natsume', lastname: 'Okafor', title: 'Cybernetics Surgeon', company: 'Bay City Med Center', email: 'n.okafor@bcmc.org', birthday: '2111-07-07', contact_frequency: 30 },
  { firstname: 'Felix', lastname: 'Morrow', title: 'Data Broker', company: 'Morrow Information Services', email: 'felix@morrowinfo.com', twitter: '@felixmorrow', birthday: '2109-12-25', contact_frequency: 14 },
  { firstname: 'Cassandra', lastname: 'Wen', title: 'Neurachem Specialist', company: 'Khumalo Biotech', email: 'c.wen@khumalobio.com', birthday: '2117-10-16', contact_frequency: 30 },
  { firstname: 'Grigori', lastname: 'Novak', title: 'Stack Smuggler', company: 'Independent', email: 'grigori@darkstack.net', birthday: '2103-08-03', contact_frequency: 90 },
];

// ---------------------------------------------------------------------------
// Cybersecurity events (15 real conferences, no duplicates)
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
    name: 'DEF CON 34',
    event_date: '2026-08-06',
    end_date: '2026-08-09',
    description: 'One of the largest and most notable hacker conventions in the world, featuring talks, workshops, and CTF competitions.',
    location: 'Las Vegas Convention Center',
    city: 'Las Vegas',
    country: 'USA',
  },
  {
    name: 'Black Hat USA 2026',
    event_date: '2026-08-01',
    end_date: '2026-08-06',
    description: 'Premier cybersecurity conference with technical training sessions and cutting-edge research briefings.',
    location: 'Mandalay Bay Convention Center',
    city: 'Las Vegas',
    country: 'USA',
  },
  {
    name: 'RSA Conference 2026',
    event_date: '2026-04-27',
    end_date: '2026-04-30',
    description: 'The world\'s leading information security conference featuring keynotes, track sessions, and an expo.',
    location: 'Moscone Center',
    city: 'San Francisco',
    country: 'USA',
  },
  {
    name: 'CCC - Chaos Communication Congress',
    event_date: '2026-12-27',
    end_date: '2026-12-30',
    description: 'Annual meeting of the international hacker scene organized by the Chaos Computer Club.',
    location: 'Congress Center Hamburg',
    city: 'Hamburg',
    country: 'Germany',
  },
  {
    name: 'ShmooCon 2026',
    event_date: '2026-03-13',
    end_date: '2026-03-15',
    description: 'East coast hacker convention focusing on technology exploitation, reverse engineering, and security.',
    location: 'Washington Hilton',
    city: 'Washington DC',
    country: 'USA',
  },
  {
    name: 'BSides San Francisco 2026',
    event_date: '2026-04-25',
    end_date: '2026-04-26',
    description: 'Community-driven security conference providing a venue for discussion and hands-on learning.',
    location: 'City View at Metreon',
    city: 'San Francisco',
    country: 'USA',
  },
  {
    name: 'CanSecWest 2026',
    event_date: '2026-05-11',
    end_date: '2026-05-13',
    description: 'Applied digital security conference featuring Pwn2Own, the world\'s most prestigious exploit contest.',
    location: 'Sheraton Wall Centre',
    city: 'Vancouver',
    country: 'Canada',
  },
  {
    name: 'HITB SecConf Amsterdam',
    event_date: '2026-06-08',
    end_date: '2026-06-12',
    description: 'Hack In The Box security conference with deep-knowledge technical talks and hands-on training.',
    location: 'De Beurs van Berlage',
    city: 'Amsterdam',
    country: 'Netherlands',
  },
  {
    name: 'Offensive Con 2026',
    event_date: '2026-02-13',
    end_date: '2026-02-14',
    description: 'International security conference focusing on offensive security and exploit development techniques.',
    location: 'Estrel Congress Center',
    city: 'Berlin',
    country: 'Germany',
  },
  {
    name: 'GrrCON 2026',
    event_date: '2026-10-08',
    end_date: '2026-10-09',
    description: 'Midwest information security conference and hacker convention with talks, workshops, and CTF.',
    location: 'DeVos Place Convention Center',
    city: 'Grand Rapids',
    country: 'USA',
  },
  {
    name: 'Wild West Hackin\' Fest 2026',
    event_date: '2026-10-21',
    end_date: '2026-10-23',
    description: 'Cybersecurity conference combining Deadwood heritage with cutting-edge security training and talks.',
    location: 'Deadwood Mountain Grand',
    city: 'Deadwood',
    country: 'USA',
  },
  {
    name: 'Troopers 2026',
    event_date: '2026-06-22',
    end_date: '2026-06-26',
    description: 'International IT security conference featuring in-depth talks on attack and defense techniques.',
    location: 'Heidelberg Print Media Academy',
    city: 'Heidelberg',
    country: 'Germany',
  },
  {
    name: 'REcon Montreal 2026',
    event_date: '2026-06-05',
    end_date: '2026-06-07',
    description: 'Conference focused on reverse engineering and advanced exploitation techniques.',
    location: 'Palais des congres de Montreal',
    city: 'Montreal',
    country: 'Canada',
  },
  {
    name: 'Nullcon Goa 2026',
    event_date: '2026-09-18',
    end_date: '2026-09-19',
    description: 'International security conference providing a platform for exchanging information on latest attack vectors and threats.',
    location: 'Holiday Inn Resort',
    city: 'Goa',
    country: 'India',
  },
  {
    name: 'Hardwear.io 2026',
    event_date: '2026-11-05',
    end_date: '2026-11-06',
    description: 'Hardware security conference and training event focusing on embedded and IoT security.',
    location: 'Beurs van Berlage',
    city: 'The Hague',
    country: 'Netherlands',
  },
];

// ---------------------------------------------------------------------------
// Tags and attributes
// ---------------------------------------------------------------------------
const tags = [
  { name: 'Envoy', color: '#7C3AED' },
  { name: 'Meth', color: '#F59E0B' },
  { name: 'CTAC', color: '#EF4444' },
  { name: 'Law Enforcement', color: '#3B82F6' },
  { name: 'Criminal', color: '#6B7280' },
  { name: 'AI Entity', color: '#10B981' },
  { name: 'Psychasec', color: '#EC4899' },
  { name: 'Quellist', color: '#8B5CF6' },
  { name: 'Protectorate', color: '#F97316' },
  { name: 'Freelancer', color: '#14B8A6' },
  { name: 'Speaker', color: '#06B6D4' },
  { name: 'Researcher', color: '#84CC16' },
];

const attributes = [
  'Enhanced Neurachem',
  'Combat Sleeve',
  'Virtual Specialist',
  'Stack Certified',
  'Diplomatic Immunity',
  'Multi-Sleeve Licensed',
  'Needlecast Rated',
  'Weapons Permit',
];

// Tag assignments: contact index -> tag indices
const tagAssignments: Record<number, number[]> = {
  0: [0, 7],        // Kovacs: Envoy, Quellist
  1: [1],           // Bancroft: Meth
  2: [1],           // Miriam: Meth
  3: [3],           // Ortega: Law Enforcement
  4: [0, 7],        // Quell: Envoy, Quellist
  5: [9],           // Vernon: Freelancer
  6: [11],          // Ava: Researcher
  8: [4],           // Reileen: Criminal
  9: [5],           // Poe: AI
  10: [9, 4],       // Trepp: Freelancer, Criminal
  11: [4, 2],       // Kadmin: Criminal, CTAC
  13: [2],          // Jaeger: CTAC
  14: [4],          // Tanaseda: Criminal
  15: [8],          // Danica: Protectorate
  16: [1, 8],       // Konrad: Meth, Protectorate
  17: [8],          // Dig 301: Protectorate
  18: [6],          // Myka: Psychasec
  19: [3],          // Abboud: Law Enforcement
  20: [9],          // Prescott: Freelancer
  21: [2, 8],       // Carrera: CTAC, Protectorate
  22: [6],          // Makita: Psychasec
  23: [0, 2],       // Yukito: Envoy, CTAC
  24: [4, 9],       // Iffy: Criminal, Freelancer
  26: [5],          // Hemingway: AI
  28: [2],          // Oshima: CTAC
  30: [8],          // Tanaka: Protectorate
  31: [0, 7],       // Vidaura: Envoy, Quellist
  32: [0, 7],       // deSoto: Envoy, Quellist
  37: [3],          // Ryker: Law Enforcement
  38: [6, 11],      // Singh: Psychasec, Researcher
  41: [6],          // Sharda: Psychasec
  42: [3, 11],      // Hasegawa: Law Enforcement, Researcher
  47: [10, 11],     // Soseki: Speaker, Researcher
  50: [11],         // Morrow: Researcher
  52: [4],          // Novak: Criminal
};

// Attribute assignments: contact index -> attribute indices
const attributeAssignments: Record<number, number[]> = {
  0: [0, 1, 6],     // Kovacs
  3: [1, 7],         // Ortega
  4: [0, 6],         // Quell
  5: [1],            // Vernon
  9: [2],            // Poe
  11: [1, 7],        // Kadmin
  13: [0, 1],        // Jaeger
  21: [0, 1, 7],     // Carrera
  22: [3, 5],        // Makita
  23: [0, 1],        // Yukito
  24: [2],           // Iffy
  28: [0, 1],        // Oshima
  31: [0, 6],        // Vidaura
  38: [3],           // Singh
  41: [3],           // Sharda
  42: [3],           // Hasegawa
  45: [2, 3],        // Johal
};

// ---------------------------------------------------------------------------
// Note templates (varied cybersecurity / Altered Carbon themed)
// ---------------------------------------------------------------------------
const noteTemplates = [
  'Discussed cortical stack encryption vulnerabilities at the last meetup. Needs follow-up on quantum-resistant algorithms.',
  'Shared insights on DHF (Digital Human Freight) interception techniques. Concerned about needlecast security.',
  'Recommended investigating the new zero-day affecting Psychasec resleeving terminals.',
  'Met at the hotel lobby. Talked about recent stack theft incidents in Bay City.',
  'Provided useful contacts in the Protectorate intelligence community for our threat assessment.',
  'Mentioned a new exploit targeting virtual interrogation environments. Could affect our construct defenses.',
  'Has been working on improved biometric authentication for sleeve verification systems.',
  'Shared a whitepaper on post-quantum cryptography applications in stack data protection.',
  'Briefed on the latest malware targeting AI hotel management systems. Poe should be informed.',
  'Discussed the ethics of real-death as a security countermeasure. Strong opinions on both sides.',
  'Flagged suspicious network activity around Head in the Clouds. May be related to illegal sleeve trafficking.',
  'Working on a vulnerability assessment of Bay City PD\'s evidence stack storage systems.',
  'Offered to present at the next conference on social engineering techniques targeting Meths.',
  'Mentioned that CTAC has been deploying new surveillance tech. Needs investigation.',
  'Provided intel on Yakuza-linked cyberattacks against Protectorate supply chains.',
  'Developing a new intrusion detection system specifically for needlecast relay stations.',
  'Shared research on side-channel attacks against cortical stack backup facilities.',
  'Met for coffee. Discussed the implications of the new UN Protectorate cybersecurity directive.',
  'Has concerns about the security of cross-world DHF transmissions. Valid threat model.',
  'Reviewed their penetration test report on Psychasec\'s customer portal. Several critical findings.',
  'Working on forensic analysis tools for corrupted cortical stack data recovery.',
  'Discussed the growing threat of deepfake sleeves and identity verification challenges.',
  'Provided a demo of their new stack-based two-factor authentication prototype.',
  'Shared threat intelligence about a new ransomware variant targeting resleeving clinics.',
  'Talked about implementing zero-trust architecture for Meth compound security systems.',
  'Recommended attending their workshop on reverse-engineering Envoy combat intuition software.',
  'Discussed supply chain attacks targeting cortical stack manufacturing facilities.',
  'Has been tracking a threat actor group linked to illegal virtual torture environments.',
  'Shared findings from their audit of the Bay City judicial system\'s stack evidence chain.',
  'Working on a proposal for standardized encryption of DHF transmissions across settled worlds.',
  'Mentioned the need for better incident response procedures for stack tampering cases.',
  'Provided analysis of the Rawling virus and its potential weaponization against stack backups.',
  'Discussed Red Hat team exercises simulating Quellist-style infrastructure attacks.',
  'Interested in collaborating on a paper about privacy implications of cortical stack surveillance.',
  'Flagged a phishing campaign targeting Psychasec employees using fake resleeving appointment links.',
  'Shared an exploit chain affecting Khumalo military-grade neurachem implants.',
  'Working on improving the security of AI personality constructs against data poisoning attacks.',
  'Discussed the legal and ethical framework for offensive cyber operations in sleeve-jacking cases.',
  'Provided data on the increasing frequency of virtual construct breakouts in detention facilities.',
  'Developing countermeasures against needle-cast man-in-the-middle attacks.',
  'Reviewed the security architecture for the new Harlan\'s World orbital defense network.',
  'Met at a conference mixer. Exchanged views on the future of digital consciousness security.',
  'Shared concerns about backdoors in commercial cortical stack firmware.',
  'Interested in contributing to our open-source stack integrity verification tool.',
  'Discussed the potential for quantum computing to break current stack encryption standards.',
  'Has a new technique for detecting cloned cortical stacks using behavioral biometrics.',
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
 * Seed the database with Altered Carbon demo data.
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
  console.log(`  ${contacts.length} contacts (Altered Carbon universe)`);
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
