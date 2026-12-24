// Everything Aya's world says. Every fact here is already stated elsewhere on
// the site (About, Experience, Achievements, the case studies, the
// Music room, Contact). Nothing is invented: to add something (a goal, a
// book, a photo), add it here.

export const INTRO_LINE = 'Hey, I’m Aya. Come explore my little world.';
export const FINAL_LINE = 'Enjoyed the little journey? I’d love to hear what you’re building.';

// What Aya says when she reaches an object for the first time (tone only).
export const GREETINGS = {
  sign: 'Not sure where to go? The sign knows.',
  notebook: 'This is where I keep my story.',
  computer: 'My projects live here.',
  telescope: 'This is where I look further.',
  camera: 'A few little pieces of me.',
  mailbox: 'There’s a letter in there for you.'
};

// The notebook: one spread per page turn.
export const NOTEBOOK = [
  {
    title: 'Hi, I’m Aya.',
    body: [
      'Aya Driouche — an AI engineering student in the fourth year of the engineering cycle at UEMF · EIDIA, in Fez, Morocco.',
      '“I’m drawn to the space between technical ideas and the people they can serve.”'
    ]
  },
  {
    title: 'What I do',
    body: ['I build AI systems that see, listen and read.'],
    list: [
      ['See', 'MosquitoVision AI · Picture Alive AI'],
      ['Listen', 'NOOD — an AI presentation coach'],
      ['Read', 'AI Document Summarizer']
    ]
  },
  {
    title: 'The journey so far',
    list: [
      ['Jan 2026', 'ActInSpace 2026 — Astrea, a satellite AI cyberdefense concept'],
      ['Mar 2026', 'STARTECH Incubator — NOOD, as AI & ML Lead'],
      ['Mar 2026', 'Women in Cybersecurity CTF by SparkSec — participant'],
      ['Apr 2026', 'Hack’Days Fès-Meknès — we worked on NOOD'],
      ['Apr 2026', 'UN Alliance of Civilizations — organizing team'],
      ['Jul 2026', 'AMD Developer Hackathon Act II — Picture Alive AI'],
      ['Jul – Aug 2026', 'AI development internship at Tig’R, Meknès']
    ]
  },
  {
    title: 'Next',
    body: [
      'Right now I’m starting a research project — more on that soon.',
      'Have a project you want to shape? An internship, a collaboration or just an idea — let’s build it together.'
    ]
  }
];

// The computer: the seven projects (taglines and stacks from the case studies).
export const PROJECTS = [
  { slug: 'mosquitovision', name: 'MosquitoVision AI', line: 'Identifying mosquitoes from photographs, and mapping where to look.', tech: ['YOLOv8n', 'ConvNeXt-Tiny', 'FastAPI', 'Next.js'], repo: 'https://github.com/aya119119/MosquitoVision-AI' },
  { slug: 'picturealive', name: 'Picture Alive AI', line: 'Photos turned into spoken explanations.', tech: ['Gemma 4', 'Kokoro-82M', 'FastAPI', 'AMD ROCm'], repo: 'https://github.com/Poppenspel-Advies/picture-alive-ai' },
  { slug: 'nood', name: 'NOOD', line: 'Coaching feedback on presentation videos.', tech: ['Whisper', 'MediaPipe', 'wav2vec2', 'FastAPI'], repo: 'https://github.com/kdeeey/NOOD-' },
  { slug: 'moodscope', name: 'MoodScope', line: 'Sorting a listener’s liked songs into four moods.', tech: ['NumPy K-Means', 'NumPy MLP', 'Streamlit', 'Plotly'], repo: 'https://github.com/aya119119/moodscope' },
  { slug: 'shifai', name: 'ShifAI', line: 'Insulin-resistance and prediabetes awareness, in three languages.', tech: ['Flutter', 'Logistic regression', 'Neural network', 'Supabase'], repo: 'https://github.com/Rabaaab/ShifAI-' },
  { slug: 'pinkops', name: 'PINKOPS', line: 'Finding suspicious Wi-Fi access points — and where they are.', tech: ['Kali Linux', 'airodump-ng', 'SciPy', 'Folium'], repo: '' },
  { slug: 'summarizer', name: 'AI Document Summarizer', line: 'Extractive summaries of PDF, DOCX and TXT files.', tech: ['Word2Vec', 'K-Means', 'Flask', 'NLTK'], repo: 'https://github.com/aya119119/ai-document-summarizer' }
];

// The telescope: the fields her projects reach into, around the research
// project she is starting. Stars are placed on a 100 × 60 sky.
export const SKY = {
  center: { label: 'Research', note: 'Just beginning — more on that soon.', x: 50, y: 32 },
  stars: [
    { label: 'Vision', note: 'MosquitoVision AI · Picture Alive AI', x: 22, y: 16 },
    { label: 'Speech & voice', note: 'NOOD — voice models adapted for Moroccan Darija', x: 76, y: 12 },
    { label: 'Language', note: 'AI Document Summarizer', x: 88, y: 38 },
    { label: 'Health', note: 'ShifAI — awareness, not diagnosis', x: 66, y: 52 },
    { label: 'Security', note: 'PINKOPS · ActInSpace · a CTF', x: 30, y: 52 },
    { label: 'Music & learning', note: 'MoodScope', x: 10, y: 36 }
  ],
  closing: 'Exploring new ideas, one project at a time.'
};

// The camera (Little pieces of me): things about Aya, in her own words, one per
// page. Every one sits in the same square frame. An entry is a picture
// ({ src }) or a looping clip ({ video, poster }); the clips are short, silent
// (no audio track) and cropped to a square, so they start straight away.
export const PHOTOS = [
  { video: 'meet/media/meknes.mp4', poster: 'meet/media/meknes.jpg', caption: 'I’m from Meknes.' },
  { video: 'meet/media/tulips.mp4', poster: 'meet/media/tulips.jpg', caption: 'Happiness lives in the smallest things.' },
  { video: 'meet/media/fred.mp4', poster: 'meet/media/fred.jpg', caption: 'My favourite singer is Fred again..' },
  { video: 'meet/media/space.mp4', poster: 'meet/media/space.jpg', caption: 'The longer I look at space, the more mysteries I find.' }
];

// The mailbox letter, written by hand: the lines are the ones already used in
// the world (the closing line, and the last page of the notebook).
export const LETTER = {
  greeting: 'Dear visitor,',
  body: [
    'Enjoyed the little journey? I’d love to hear what you’re building.',
    'Have a project you want to shape? An internship, a collaboration or just an idea — let’s build it together.'
  ],
  closing: 'Warmly,',
  signature: 'Aya Driouche'
};

// The mailbox letter: the contact links already on the site.
export const CONTACT = [
  { label: 'Email', value: 'aya.driouche@eidia.ueuromed.org', href: 'mailto:aya.driouche@eidia.ueuromed.org' },
  { label: 'LinkedIn', value: 'Aya Driouche', href: 'https://www.linkedin.com/in/aya-driouche-539b53337' },
  { label: 'GitHub', value: 'aya119119', href: 'https://github.com/aya119119' },
  { label: 'Résumé', value: 'PDF', href: 'resume/Aya-Driouche-Resume.pdf' },
  { label: 'Write here', value: 'The contact form', href: '#contact' }
];

// Small discoveries off the trail (tone only).
export const DISCOVERIES = {
  star: 'A little silver star, hidden by the shore.',
  flowers: 'A quiet ring of wildflowers.',
  bench: 'The best view in the valley.'
};

// Destinations on the trail sign.
export const DESTINATIONS = [
  { id: 'notebook', label: 'My story' },
  { id: 'computer', label: 'Projects' },
  { id: 'telescope', label: 'Research' },
  { id: 'camera', label: 'Little pieces of me' },
  { id: 'mailbox', label: 'Contact' }
];
