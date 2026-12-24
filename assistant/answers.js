// The assistant's built-in answers: free, instant, and checked by Aya.
//
// Every answer here is written from the portfolio's own text (About,
// Experience, the case studies, Achievements, Toolkit, Contact). When the site
// changes, update the matching answer. Nothing here may say more than the site.
//
// How matching works (see match() at the bottom):
//   1. small talk (hi, thanks, who are you)
//   2. a project name   → the project, plus what is asked (stack, results, …)
//   3. an event name    → that event
//   4. a topic          → e.g. studies, contact, internships, skills
//   5. a technology     → where Aya used it (read live from toolkit/data.js)
// If nothing matches, the assistant asks the free AI (if connected) or points
// to Aya's email.
//
// Links: [text](#projects/slug), [text](resume/…pdf) or [text](https://github.com/…)

export const EMAIL = 'aya.driouche@eidia.ueuromed.org';
const CV = '[résumé (PDF)](resume/Aya-Driouche-Resume.pdf)';
const cs = (slug, name) => `[${name} case study](#projects/${slug})`;
const ln = (slug, name) => `[${name}](#projects/${slug})`;

// ── Projects ──────────────────────────────────────────────────────────────
// aspects: what · problem · how · stack · results · when · team · code · limits · demo
export const PROJECTS = [
  {
    slug: 'mosquitovision',
    name: 'MosquitoVision AI',
    aliases: ['mosquitovision', 'mosquito vision', 'mosquito', 'mosquitoes', 'mosquitos', 'moustique', 'moustiques'],
    what: 'MosquitoVision AI is a platform for mosquito surveillance: it identifies mosquitoes in photographs (genus Aedes, Anopheles or Culex), maps where they have been recorded, and points to areas where more surveillance could help.',
    problem: 'Mosquito surveillance needs two things: knowing which mosquitoes are present and knowing where to look. Identifying a specimen usually takes a trained eye, and occurrence records, environment and weather sit in separate sources. Aedes, Anopheles and Culex transmit diseases such as dengue, malaria and West Nile virus.',
    how: 'A photo goes through a pipeline of specialised models: YOLOv8n finds the mosquito, U-Net segments it, and a ConvNeXt-Tiny classifier identifies the genus, with Grad-CAM showing what it looked at. Separately, a Random Forest built on GBIF records and NASA POWER data estimates environmental suitability on an interactive map.',
    stack: 'Next.js 15, React 19, TypeScript and Tailwind on the frontend; FastAPI and SQLite on the backend; YOLOv8n, U-Net, ConvNeXt-Tiny, Grad-CAM and a Random Forest for the models; GBIF, NASA POWER and Mosquito Alert data; deployed on Vercel and Hugging Face Spaces.',
    results: '97.4% detection recall (YOLOv8n, held-out set), 77.1% balanced accuracy (Classifier V2, Mosquito Alert test crops) and a 0.890 Dice score (U-Net, against mostly unchecked SAM 2 masks). An audit found only 645 independent photos in the original 3,000-image dataset. The Aedes suitability model beat both baselines on new regions and later years.',
    when: 'MosquitoVision AI started in 2026 and is still in progress.',
    code: 'The code is public: [github.com/aya119119/MosquitoVision-AI](https://github.com/aya119119/MosquitoVision-AI).',
    limits: 'Anopheles and Culex suitability maps are unreliable; the classifier is weak on Anopheles (38.5% on 13 test crops) and drops to about 46% on another dataset; no expert has verified the outputs yet; and it does not diagnose diseases or predict outbreaks.'
  },
  {
    slug: 'moodscope',
    name: 'MoodScope',
    aliases: ['moodscope', 'mood scope'],
    what: 'MoodScope is a music research app that sorts a listener’s liked Spotify songs into four moods (Hype, Happy, Chill and Sad), combining clustering with a neural network, both written from scratch in NumPy.',
    problem: 'Streaming libraries are organised by artist, album and genre, but people often choose music by mood. It also makes a clear testbed for comparing unsupervised and supervised learning on the same songs.',
    how: 'Liked songs come from Spotify (read-only sign-in) and mood and genre tags from Last.fm. The features are scaled and projected with PCA, a custom NumPy K-Means groups the songs, and a custom NumPy MLP (8 → 16 → 8 → 4) classifies them into four moods.',
    stack: 'Streamlit and Plotly for the app; NumPy for the custom K-Means and MLP; scikit-learn only for PCA and StandardScaler; Spotipy and pylast for the Spotify and Last.fm APIs.',
    results: 'Silhouette Score and Davies-Bouldin were computed for k = 2 to 8. Both score k = 2 best (Silhouette 0.745, Davies-Bouldin 0.424), while the app keeps four moods (k = 4) for the classification. Every step is explained in the app’s research-paper section.',
    when: 'Aya made MoodScope in 2026.',
    code: 'The code is public: [github.com/aya119119/moodscope](https://github.com/aya119119/moodscope).',
    limits: 'The mood vectors include synthetic augmentation, so results describe those constructed features. Spotify access is limited to whitelisted accounts while the app is in Spotify’s Development Mode.',
    demo: 'There’s a demo video in the case study. The Streamlit app itself only works for whitelisted Spotify accounts.'
  },
  {
    slug: 'pinkops',
    name: 'PINKOPS',
    aliases: ['pinkops', 'pink ops', 'wireless security detection'],
    what: 'PINKOPS is a cybersecurity project that finds suspicious Wi-Fi access points and shows where they are on a map. It was built at UEMF in November 2025 by a team of five.',
    problem: 'A rogue access point can imitate a real network or sit quietly next to one, and devices often connect automatically, so it can intercept traffic from many users. From a list of network names it’s hard to tell which are suspicious, and harder to know where they are.',
    how: 'Passive Wi-Fi scanning with airodump-ng on Kali Linux from five positions on campus; a Python step cleans the data; detection rules give each access point a risk score from 0 to 100; trilateration estimates where each transmitter is; results appear in a colour-coded terminal view, an interactive Folium map and a JSON export.',
    stack: 'Kali Linux, airodump-ng and Alfa adapters in monitor mode; Python 3 with Pandas, NumPy and SciPy; Folium for the map.',
    results: 'An end-to-end pipeline from radio signals to a map of threats, with a risk score for each access point and a test mode that runs everything on example data without hardware.',
    when: 'PINKOPS was built in November 2025 at UEMF.',
    team: 'A team of five: Zahira Boulanouar, Salma El Messoussi, Aicha Zouine, Rabab Agoujim and Aya Driouche.',
    code: 'PINKOPS has no public repository. The case study has the details and a demo video.',
    limits: 'The next step named in the case study is a database to follow devices over time.'
  },
  {
    slug: 'picturealive',
    name: 'Picture Alive AI',
    aliases: ['picture alive', 'picturealive', 'picture-alive'],
    what: 'Picture Alive AI turns a photo into a spoken explanation: it describes the image, writes a narration for the chosen purpose (education, accessibility, heritage and tourism, or content creation) and reads it aloud. Aya took part in building it at the AMD Developer Hackathon Act II in July 2026.',
    problem: 'Images carry information not everyone can reach: someone with low vision can’t see the scene, a visitor may not know a monument’s story, and a student may not know what to look for.',
    how: 'A FastAPI backend sends the photo to Gemma 4, which first analyses the image and then writes a mode-specific text that streams back to the page. Kokoro-82M, a small open text-to-speech model running locally on an AMD Radeon GPU through ROCm, reads it aloud as a WAV file.',
    stack: 'Python 3.12, FastAPI and server-sent events; Gemma 4 (gemma-4-26b-a4b-it) and Kokoro-82M; AMD Radeon with ROCm; pytest for testing.',
    results: 'It was built during the AMD Developer Hackathon Act II, where the team took part as participants. A demo video is on YouTube, linked in the case study.',
    when: 'July 2026, at the AMD Developer Hackathon Act II.',
    team: 'It was a team project at the AMD Developer Hackathon Act II, where Aya took part as a participant.',
    code: 'The code is public: [github.com/Poppenspel-Advies/picture-alive-ai](https://github.com/Poppenspel-Advies/picture-alive-ai).'
  },
  {
    slug: 'nood',
    name: 'NOOD',
    aliases: ['nood', 'presentation coach', 'ai coach'],
    what: 'NOOD is an AI presentation coach: it analyses a presentation video for body language, speech delivery and whether the tone fits the content, then gives a score, a grade and coaching feedback. It’s a team project that Aya was part of, developed in the STARTECH Incubator (3rd edition).',
    problem: 'Feedback on presenting usually depends on a coach or an audience, comes late and is hard to make specific. Practising alone gives no feedback at all.',
    how: 'A FastAPI backend analyses body language with MediaPipe, speech with Whisper plus librosa and pYIN for prosody, and emotion and tone with a TensorFlow Lite model, wav2vec2 and an LLM. The overall score weights speech 40%, body language 30% and tone–content fit 30%.',
    stack: 'FastAPI; MediaPipe and TensorFlow Lite; Whisper, librosa, pYIN and wav2vec2; SpeechBrain in the vocal analysis; LLM-based tone analysis.',
    results: 'Each analysis returns a JSON report with an overall score, a grade and coaching feedback, shown on an interactive video timeline.',
    when: 'In 2026: developed in the STARTECH Incubator (March 4–6, 2026, BlueSpace · UEMF Fès), and worked on again at Hack’Days Fès-Meknès (April 16–17, 2026).',
    team: 'NOOD is a team project: they built it together, bringing machine learning and AI to speech, body language and tone, and Aya was part of the team.',
    code: 'The code is on GitHub: [github.com/kdeeey/NOOD](https://github.com/kdeeey/NOOD-).'
  },
  {
    slug: 'shifai',
    name: 'ShifAI',
    aliases: ['shifai', 'shif ai', 'prediabetes', 'insulin', 'diabetes'],
    what: 'ShifAI is a health-awareness app about insulin resistance and prediabetes risk, in English, French and Arabic. It estimates risk, calculates the HOMA-IR index, reads lab-report photos, and offers Moroccan food guidance and activity tracking.',
    problem: 'Insulin resistance and prediabetes usually develop without obvious symptoms, and lab values like fasting glucose and insulin mean little without an explanation. Prediabetes can progress to type 2 diabetes.',
    how: 'Logistic regression and a small neural network, trained in Python on NHANES data, give a basic model and a lab model. The Flutter app adds HOMA-IR, lab-report text recognition with Google ML Kit, trends, food guidance and activity tracking, with Supabase accounts and an encrypted local cache.',
    stack: 'Flutter and Dart with Google ML Kit; Python with logistic regression and a neural network; Supabase with Row-Level Security; an AES-GCM encrypted local cache and secure storage.',
    results: 'Basic model: AUC 0.802 cross-validated and 0.816 on newer data. Lab model: AUC 0.869 cross-validated and 0.884 on newer data.',
    when: 'ShifAI started in 2026 and is still in progress.',
    code: 'The code is on GitHub: [github.com/Rabaaab/ShifAI](https://github.com/Rabaaab/ShifAI-).',
    limits: 'The models were trained on the US NHANES population and have no external validation yet. ShifAI is an awareness tool, not a diagnostic device, and an experimental skin-photo model is not in the app.'
  },
  {
    slug: 'summarizer',
    name: 'AI Document Summarizer',
    aliases: ['summarizer', 'summariser', 'document summarizer', 'summary app', 'summarization', 'summarisation', 'resume de document', 'tigr', 'tig r'],
    what: 'The AI Document Summarizer picks the most representative sentences from PDF, DOCX and TXT files to make an extractive summary. Aya built it during her AI development internship at Tig’R, Meknès (Jul 1 – Aug 8, 2026).',
    problem: 'Long documents take time to read, and finding their key points is manual work. An extractive summary only uses the document’s own sentences, so it can’t introduce statements the source never made.',
    how: 'Files are read with PyMuPDF and python-docx, split into sentences and stemmed with NLTK. Word2Vec embeddings are trained on the document itself with Gensim, sentences are clustered with K-Means, and the most representative ones form the summary. It runs as a Flask web app with login, history and settings.',
    stack: 'Flask, PyMuPDF and python-docx; NLTK, Gensim Word2Vec, scikit-learn K-Means and NumPy; HTML, CSS, JavaScript and Tailwind CSS; pytest.',
    results: '26 test functions across six modules, documented in the README. No benchmark of summary quality is reported.',
    when: 'Jul 1 – Aug 8, 2026, during her internship at Tig’R, Meknès.',
    team: 'Aya engineered the summarisation pipeline (Word2Vec and K-Means), served by a Flask backend with a client frontend, during her internship at Tig’R.',
    code: 'The code is public: [github.com/aya119119/ai-document-summarizer](https://github.com/aya119119/ai-document-summarizer).',
    limits: 'The free-text instruction box isn’t connected yet, and Word2Vec trained on one short document gives weaker vectors than a large corpus. A next step could add an abstractive LLM layer while keeping extraction.',
    demo: 'There’s a demo video in the case study.'
  }
];

// What part of a project is being asked about. First match wins.
const ASPECTS = [
  ['code', ['github', 'repo', 'repository', 'source code', 'code', 'open source', 'git']],
  ['results', ['result', 'results', 'accuracy', 'score', 'scores', 'performance', 'perform', 'metric', 'metrics', 'auc', 'recall', 'dice', 'how well', 'how good', 'numbers', 'outcome', 'resultat', 'resultats']],
  ['team', ['team', 'role', 'contribution', 'contribute', 'contributed', 'who built', 'who made', 'who worked', 'members', 'alone', 'solo', 'her part', 'she do', 'did she do', 'equipe']],
  ['limits', ['limitation', 'limitations', 'limit', 'limits', 'weakness', 'weaknesses', 'drawback', 'drawbacks', 'improve', 'next step', 'next steps', 'future']],
  ['demo', ['demo', 'video', 'watch', 'try it', 'live']],
  ['when', ['when', 'date', 'what year', 'which year', 'how long', 'quand']],
  ['stack', ['stack', 'tech', 'techs', 'technology', 'technologies', 'tools', 'tool', 'framework', 'frameworks', 'library', 'libraries', 'language', 'languages', 'built with', 'made with', 'use', 'used', 'using', 'model', 'models', 'outils']],
  ['problem', ['why', 'problem', 'purpose', 'goal', 'matter', 'matters', 'motivation', 'pourquoi']],
  ['how', ['how', 'work', 'works', 'pipeline', 'architecture', 'process', 'comment']]
];

// ── Events and community ──────────────────────────────────────────────────
export const EVENTS = [
  {
    aliases: ['amd', 'hackathon act ii', 'act ii', 'act 2'],
    answer: `Aya took part in the AMD Developer Hackathon Act II (July 2026) as a participant. The team built Picture Alive AI, which turns photos into spoken explanations with Gemma 4 and a text-to-speech model running on AMD GPUs. See the ${cs('picturealive', 'Picture Alive AI')}.`
  },
  {
    aliases: ['hackdays', 'hack days', 'hack day', 'hackday'],
    answer: `Hack’Days Fès-Meknès (April 16–17, 2026, Euromed Innovation Center) was a two-day innovation and entrepreneurship bootcamp at UEMF with TAMWILCOM (InnovInvest fund) and BlueSpace by Bank of Africa: mentoring, project design and final pitches. Aya’s team worked on NOOD. See the ${cs('nood', 'NOOD')}.`
  },
  {
    aliases: ['startech', 'star tech', 'incubator', 'incubateur', 'bluespace', 'blue space'],
    answer: `In the STARTECH Incubator (3rd edition, March 4–6, 2026, BlueSpace by Bank of Africa · UEMF Fès), Aya and her team worked on NOOD, an AI presentation coach. See the ${cs('nood', 'NOOD')}.`
  },
  {
    aliases: ['forum', 'future gate', 'palais des congres', 'formation et de l emploi', 'training and employment'],
    answer: 'Aya was at the Fès-Meknès Regional Forum for Training and Employment (Forum Régional de la Formation et de l’Emploi), May 14–16, 2026 at the Palais des Congrès, Fès, under the theme “Fès-Meknès Future Gate – Build Your Way”.'
  },
  {
    aliases: ['un alliance', 'alliance of civilizations', 'alliance des civilisations', 'unaoc', 'united nations', 'international meetings'],
    answer: 'Aya was on the organizing team of the UN Alliance of Civilizations International Meetings at UEMF (April 27–28, 2026), on the future of human civilization in the age of AI. The event brought together over 2,500 people from more than 70 countries.'
  },
  {
    aliases: ['actinspace', 'act in space', 'astrea', 'satellite', 'space'],
    answer: 'At ActInSpace 2026 (January 30–31, 2026, Euromed Innovation Center), Aya worked on Astrea, a satellite AI cyberdefense telemetry concept, during a 48-hour sprint.'
  },
  {
    aliases: ['ctf', 'capture the flag', 'women in cybersecurity', 'women in cyber', 'sparksec', 'spark sec', 'hack the box', 'hackthebox', 'elitesec', '1337'],
    answer: 'On March 8, 2026, Aya took part in the Women in Cybersecurity CTF, a capture-the-flag competition by SparkSec at UEMF, with ELITESEC (UM6P), 1337 Benguerir and Hack The Box.'
  }
];

// ── Topics ────────────────────────────────────────────────────────────────
// keys: each inner list is a set of words that must ALL appear (after normalising).
const PROJECT_LIST = 'Aya has seven projects on the site:\n' + [
  ['mosquitovision', 'MosquitoVision AI', 'identifying mosquitoes from photos and mapping where to look'],
  ['moodscope', 'MoodScope', 'sorting liked songs into four moods'],
  ['pinkops', 'PINKOPS', 'finding suspicious Wi-Fi access points'],
  ['picturealive', 'Picture Alive AI', 'photos turned into spoken explanations'],
  ['nood', 'NOOD', 'an AI presentation coach'],
  ['shifai', 'ShifAI', 'prediabetes awareness in three languages'],
  ['summarizer', 'AI Document Summarizer', 'extractive summaries of documents']
].map(([s, n, d]) => `• [${n}](#projects/${s}): ${d}`).join('\n');

const EVENTS_LIST = 'Recent highlights:\n' + [
  'AMD Developer Hackathon Act II (July 2026): participant, built Picture Alive AI',
  'Fès-Meknès Regional Forum for Training and Employment (May 2026)',
  'UN Alliance of Civilizations International Meetings (April 2026): organizing team',
  'Hack’Days Fès-Meknès (April 2026): worked on NOOD',
  'Women in Cybersecurity CTF by SparkSec (March 2026): participant',
  'STARTECH Incubator, 3rd edition (March 2026): NOOD, an AI presentation coach',
  'ActInSpace 2026 (January 2026): Astrea, a satellite cyberdefense concept'
].map((l) => '• ' + l).join('\n');

export const TOPICS = [
  { keys: [['working', 'on'], ['currently'], ['right', 'now'], ['latest'], ['recent'], ['nowadays'], ['these', 'days']],
    answer: `Right now, two projects are in progress (2026 – present): ${ln('mosquitovision', 'MosquitoVision AI')}, which identifies mosquitoes from photos and maps where to look, and ${ln('shifai', 'ShifAI')}, a prediabetes-awareness app in three languages. Her most recent work is ${ln('picturealive', 'Picture Alive AI')} from the AMD hackathon (July 2026) and the ${ln('summarizer', 'AI Document Summarizer')} from her internship at Tig’R (Jul 1 – Aug 8, 2026).` },

  { keys: [['journey'], ['story'], ['path'], ['background'], ['parcours'], ['timeline']],
    answer: `Aya is a 4th-year AI engineering student at UEMF (EIDIA) in Fez. Along the way:\n• Nov 2025: ${ln('pinkops', 'PINKOPS')}, finding suspicious Wi-Fi access points, with a team of five\n• Jan 2026: ActInSpace, the Astrea satellite cyberdefense concept\n• Mar 2026: ${ln('nood', 'NOOD')} in the STARTECH Incubator\n• Apr 2026: Hack’Days Fès-Meknès, working on NOOD\n• 2026 – present: ${ln('mosquitovision', 'MosquitoVision AI')} and ${ln('shifai', 'ShifAI')}\n• Summer 2026: ${ln('picturealive', 'Picture Alive AI')} at the AMD hackathon, and an AI development internship at Tig’R, Meknès` },

  // Personal things the site doesn't cover: answered honestly, never guessed.
  // Private things: a kind boundary (no email). Age, languages, tastes and the
  // like are left to the AI, which reads Aya's own answers in about-me.md.
  { keys: [['married'], ['boyfriend'], ['husband'], ['girlfriend'], ['salary'], ['phone'], ['phone', 'number'], ['address'], ['religion']],
    answer: 'That’s something Aya keeps personal 🙂 I’m happy to tell you about her projects, her studies or what she’s building right now.',
    fr: 'Ça, Aya le garde pour elle 🙂 Je peux vous parler de ses projets, de ses études ou de ce qu’elle construit en ce moment.' },

  { keys: [['instagram'], ['twitter'], ['socials'], ['social', 'media'], ['x', 'account']],
    answer: 'You can find Aya on [Instagram](https://www.instagram.com/ayaa_aa119/), [LinkedIn](https://www.linkedin.com/in/aya-driouche-539b53337), [X](https://x.com/aya_driouche) and [GitHub](https://github.com/aya119119).' },

  { keys: [['open', 'internship'], ['looking', 'internship'], ['available'], ['availability'], ['hire'], ['hiring'], ['recruit'], ['recruiting'], ['collaborate'], ['collaboration'], ['opportunity'], ['opportunities'], ['work', 'with', 'her'], ['work', 'together'], ['job', 'offer'], ['job', 'opening'], ['stage'], ['stagiaire'], ['offer']],
    answer: `Aya is open to internships, collaborations and new ideas. Have a project you want to shape? Let’s build it together: write to her at ${EMAIL}.`,
    fr: `Aya est ouverte aux stages, aux collaborations et aux nouvelles idées. Un projet à construire ? Écrivez-lui : ${EMAIL}.` },

  { keys: [['contact'], ['email'], ['mail'], ['reach'], ['message'], ['linkedin'], ['get', 'touch'], ['talk', 'her'], ['joindre'], ['contacter']],
    answer: `The best way to reach Aya is by email: ${EMAIL}. There’s also a contact form at the bottom of the site.`,
    fr: `Le plus simple est de lui écrire : ${EMAIL}. Il y a aussi un formulaire de contact en bas du site.` },

  { keys: [['resume'], ['cv'], ['curriculum']],
    answer: `You can download Aya’s ${CV}.`,
    fr: `Vous pouvez télécharger son ${CV}.` },

  { keys: [['computer', 'vision'], ['image'], ['images'], ['vision'], ['detection'], ['segmentation'], ['yolo']],
    answer: `Her computer-vision work: ${ln('mosquitovision', 'MosquitoVision AI')} (detecting, segmenting and classifying mosquitoes with YOLOv8n, U-Net and ConvNeXt-Tiny), ${ln('picturealive', 'Picture Alive AI')} (Gemma 4 describing photos) and ${ln('nood', 'NOOD')} (body-language analysis with MediaPipe).` },

  { keys: [['nlp'], ['natural', 'language'], ['text'], ['llm'], ['llms']],
    answer: `On language: the ${ln('summarizer', 'AI Document Summarizer')} (Word2Vec and K-Means extractive summaries), LLM-based tone analysis in ${ln('nood', 'NOOD')}, and Gemma 4 writing narrations in ${ln('picturealive', 'Picture Alive AI')}.` },

  { keys: [['speech'], ['audio'], ['voice'], ['darija'], ['whisper']],
    answer: `On speech: ${ln('nood', 'NOOD')}, a team project she was part of, analyses speech delivery with Whisper, librosa, pYIN and wav2vec2, with voice models adapted for Moroccan Darija. ${ln('picturealive', 'Picture Alive AI')} also turns text into speech with Kokoro-82M.` },

  { keys: [['health'], ['medical'], ['healthcare'], ['medicine'], ['sante']],
    answer: `Health-related work: ${ln('shifai', 'ShifAI')} (prediabetes and insulin-resistance awareness) and ${ln('mosquitovision', 'MosquitoVision AI')} (mosquito surveillance for public health).` },

  { keys: [['cybersecurity'], ['security'], ['cyber'], ['hacking'], ['securite']],
    answer: `On cybersecurity: ${ln('pinkops', 'PINKOPS')} finds suspicious Wi-Fi access points and maps them; at ActInSpace 2026 she worked on Astrea, a satellite cyberdefense concept; and she took part in the Women in Cybersecurity CTF by SparkSec (March 2026).` },

  { keys: [['mobile'], ['app', 'phone'], ['flutter']],
    answer: `Her mobile work is ${ln('shifai', 'ShifAI')}, a Flutter app in English, French and Arabic.` },

  { keys: [['internship'], ['intern'], ['experience'], ['experiences'], ['worked'], ['where', 'work'], ['career']],
    answer: `Her experience so far:\n• NOOD, an AI presentation coach built as a team, developed in the STARTECH Incubator (2026, BlueSpace · UEMF Fès).\n• AI development internship at Tig’R, Meknès (Jul 1 – Aug 8, 2026), where she built the ${ln('summarizer', 'AI Document Summarizer')}.` },

  { keys: [['study'], ['studies'], ['studying'], ['student'], ['degree'], ['major'], ['year'], ['etudie'], ['etudes'], ['etudiante'], ['filiere'], ['education']],
    answer: 'Aya is a 4th-year AI engineering student at UEMF (EIDIA) in Fez, Morocco.',
    fr: 'Aya est en 4e année d’ingénierie en intelligence artificielle à l’UEMF (EIDIA), à Fès.' },

  { keys: [['school'], ['university'], ['uni'], ['college'], ['uemf'], ['eidia'], ['euromed'], ['ecole'], ['universite']],
    answer: 'Aya studies AI engineering (4th year) at EIDIA, part of UEMF, the Euro-Mediterranean University of Fez in Morocco.',
    fr: 'Aya étudie l’ingénierie en IA (4e année) à l’EIDIA, à l’UEMF (Université Euro-Méditerranéenne de Fès).' },

  { keys: [['where', 'based'], ['where', 'live'], ['where', 'she', 'from'], ['location'], ['city'], ['country'], ['morocco'], ['fez'], ['fes'], ['habite'], ['maroc']],
    answer: 'Aya is based in Fez, Morocco.',
    fr: 'Aya est basée à Fès, au Maroc.' },

  { keys: [['achievement'], ['achievements'], ['award'], ['awards'], ['hackathon'], ['hackathons'], ['competition'], ['competitions'], ['event'], ['events'], ['community'], ['volunteer'], ['evenements']],
    answer: EVENTS_LIST },

  { keys: [['programming'], ['coding'], ['code', 'language'], ['code', 'languages'], ['languages', 'she', 'use'], ['languages', 'know']],
    answer: 'Python is the centre of her work, used in every project. She has also used TypeScript (MosquitoVision AI), JavaScript (AI Document Summarizer) and Dart (ShifAI), and studied SQL in her UEMF programme.' },

  { keys: [['skill'], ['skills'], ['good', 'at'], ['expertise'], ['strength'], ['strengths'], ['specialize'], ['specialise'], ['specialty'], ['speciality'], ['know'], ['competences'], ['toolkit'], ['tech', 'stack']],
    answer: 'Aya works on applied AI: computer vision (MosquitoVision AI, Picture Alive AI), speech and multimodal analysis (NOOD), machine learning from scratch (MoodScope), health prediction (ShifAI), NLP (AI Document Summarizer) and wireless security (PINKOPS). Python is in every project; the Toolkit section shows every technology and where she used it.' },

  { keys: [['music', 'site'], ['music', 'room'], ['music', 'player'], ['music', 'disc'], ['song', 'site'], ['songs', 'site'], ['song', 'play'], ['songs', 'play'], ['playlist'], ['disc'], ['soundcloud']],
    answer: `The music disc on the site plays a small playlist; each song plays a 30-second preview. For music in her projects, see ${ln('moodscope', 'MoodScope')}.` },

  { keys: [['meet', 'me']],
    answer: 'Meet me is a short tour where a 3D Aya walks through a few stops and introduces herself. Open it here: #meet' },

  { keys: [['this', 'site'], ['this', 'website'], ['this', 'portfolio'], ['website', 'built'], ['portfolio', 'built'], ['site', 'made']],
    answer: 'This portfolio is hand-built with HTML, CSS and JavaScript, with the 3D parts made in three.js.' },

  { keys: [['team'], ['teamwork'], ['teams']],
    answer: `Aya often works in teams: ${ln('pinkops', 'PINKOPS')} with four teammates, ${ln('nood', 'NOOD')} built together as a team, and ${ln('picturealive', 'Picture Alive AI')} at the AMD hackathon.` },

  { keys: [['github'], ['repo'], ['repos'], ['repositories'], ['code']],
    answer: 'Her public repos include [MosquitoVision AI](https://github.com/aya119119/MosquitoVision-AI), [MoodScope](https://github.com/aya119119/moodscope) and the [AI Document Summarizer](https://github.com/aya119119/ai-document-summarizer). Team projects: [NOOD](https://github.com/kdeeey/NOOD-), [ShifAI](https://github.com/Rabaaab/ShifAI-) and [Picture Alive AI](https://github.com/Poppenspel-Advies/picture-alive-ai).' },

  { keys: [['project'], ['projects'], ['built'], ['build'], ['made'], ['work'], ['portfolio'], ['projet'], ['projets'], ['realisations']],
    answer: PROJECT_LIST,
    fr: PROJECT_LIST.replace('Aya has seven projects on the site:', 'Aya a sept projets sur le site :') },

  { keys: [['who'], ['about', 'her'], ['about', 'aya'], ['tell', 'me', 'about', 'her'], ['introduce'], ['presente'], ['qui']],
    answer: 'Aya Driouche is a 4th-year AI engineering student at UEMF (EIDIA) in Fez, Morocco. She’s drawn to the space between technical ideas and the people they can serve, and builds applied AI projects in computer vision, speech, language and health.',
    fr: 'Aya Driouche est étudiante en 4e année d’ingénierie en IA à l’UEMF (EIDIA), à Fès. Elle construit des projets d’IA appliquée : vision par ordinateur, parole, langage et santé.' }
];

// ── Small talk ────────────────────────────────────────────────────────────
const SMALL = [
  { re: /^(hi|hello|hey|hiya|yo|salut|bonjour|salam|salaam|coucou|good (morning|afternoon|evening))\b[\s!.?]*$/, answer: 'Hi! Ask me anything about Aya: her projects, studies, experience or how to reach her.', fr: 'Bonjour ! Posez-moi une question sur Aya : ses projets, ses études, son expérience ou comment la contacter.' },
  { re: /^(thanks?|thank you|thx|merci|ty)\b/, answer: 'You’re welcome! Anything else about Aya?', fr: 'Avec plaisir ! Autre chose sur Aya ?' },
  { re: /^(bye|goodbye|see you|ciao|au revoir)\b/, answer: 'Bye! Thanks for visiting.', fr: 'Au revoir, merci de votre visite !' },
  { re: /\b(who|what) are you\b|\bare you (a )?(bot|ai|real|human)\b|\byour name\b/, answer: 'I’m a little companion living in Aya’s portfolio. I answer questions about her from what’s on this site.', fr: 'Je suis un petit compagnon qui vit dans le portfolio d’Aya. Je réponds à partir de ce qui est sur ce site.' },
  { re: /\bwhat can you do\b|\bhelp\b|\bwhat (can|should) i ask\b/, answer: 'You can ask about her projects (try “What is NOOD?”), her studies, experience, achievements, the technologies she’s used, or how to contact her.' }
];

// ── Matching ──────────────────────────────────────────────────────────────
const FRENCH = /\b(qui|quoi|quel|quelle|quels|ses|est|elle|projets?|etudes?|comment|pourquoi|bonjour|salut|merci|ecole|contacter|stage|travaille)\b/;

export function normalize(text) {
  return ' ' + String(text).toLowerCase()
    .replace(/c\+\+/g, ' cplusplus ')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[’'`]/g, ' ')
    .replace(/[^a-z0-9+.#]+/g, ' ')
    .replace(/\.(?=\s|$)/g, ' ')
    .replace(/\s+/g, ' ').trim() + ' ';
}

// Matches a word or phrase, also in the plural ("internship" finds "internships").
const has = (q, phrase) => q.includes(' ' + phrase + ' ') || q.includes(' ' + phrase + 's ');

// Technologies come from the toolkit itself, so they stay in sync with it.
let toolkit = null;
const EXTRA_ALIASES = {
  cpp: ['cplusplus', 'c plus plus'], llms: ['llm', 'llms', 'large language model', 'large language models'],
  cnn: ['cnn', 'cnns', 'convolutional'], sklearn: ['sklearn', 'scikit', 'scikit learn'],
  vlm: ['vlm', 'vlms', 'vision language model'], mlp: ['mlp', 'neural network', 'neural networks'],
  yolo: ['yolo', 'yolov8', 'yolov8n'], tensorflow: ['tensorflow', 'tflite'], web: ['html', 'css'],
  deploy: ['vercel', 'hugging face', 'huggingface'], musicapis: ['spotify api', 'last.fm', 'lastfm'],
  geodata: ['gbif', 'nasa power', 'nasa'], kali: ['kali'], git: ['git'], nextjs: ['nextjs', 'next.js', 'next js'],
  librosa: ['librosa', 'pyin'], logreg: ['logistic regression'], randomforest: ['random forest'],
  kmeans: ['kmeans', 'k means', 'k-means'], gradcam: ['grad cam', 'gradcam', 'grad-cam'], convnext: ['convnext'],
  unet: ['unet', 'u net', 'u-net'], mlkit: ['ml kit', 'mlkit'], airodump: ['airodump', 'airodump ng']
};

export async function loadToolkit() {
  if (toolkit) return toolkit;
  try {
    const { categories, PROJECT_NAMES } = await import('../toolkit/data.js');
    toolkit = [];
    for (const cat of categories) {
      for (const t of cat.techs || []) {
        const fromName = t.name.toLowerCase().split(/\s*(?:·|&|\(|\))\s*/).map((s) => s.trim()).filter((s) => s.length > 0);
        const aliases = [...new Set([...fromName, ...(EXTRA_ALIASES[t.id] || [])].map((a) => normalize(a).trim()).filter((a) => a && a !== 'github'))];
        const known = t.uses && !t.uses.startsWith('[To add');
        const projects = (t.projects || []).map((p) => `[${PROJECT_NAMES[p] || p}](#projects/${p})`);
        toolkit.push({ name: t.name, aliases, answer: known
          ? `Yes. ${t.name}: ${t.uses}${projects.length && projects.length < 7 ? ` See ${projects.join(', ')}.` : ''}`
          : `${t.name} is in Aya’s toolkit (${t.what.replace(/\.$/, '').replace(/^./, (c) => c.toLowerCase())}). The site doesn’t say yet which project she used it in.` });
      }
    }
  } catch {
    toolkit = [];
  }
  return toolkit;
}

function pick(entry, french) {
  return (french && entry.fr) || entry.answer;
}

// Returns an answer string, or null when the question isn't covered.
export function match(question) {
  const q = normalize(question);
  const french = FRENCH.test(q);

  for (const s of SMALL) if (s.re.test(q.trim())) return pick(s, french);

  // A project by name, then which part of it is asked about.
  const mentioned = PROJECTS.filter((p) => p.aliases.some((a) => has(q, normalize(a).trim())));
  if (mentioned.length === 1) {
    const p = mentioned[0];
    const word = /\bmore\b|\bdetail/.test(q) ? 'how' : null;
    let aspect = word;
    if (!aspect) for (const [name, words] of ASPECTS) if (p[name] && words.some((w) => has(q, w))) { aspect = name; break; }
    const text = p[aspect || 'what'] || p.what;
    return `${text}\n\nMore in the ${cs(p.slug, p.name)}.`;
  }
  if (mentioned.length > 1) {
    return mentioned.map((p) => `• **${p.name}**: ${p.what}`).join('\n') + '\n\nEach one has a case study under Projects.';
  }

  for (const e of EVENTS) if (e.aliases.some((a) => has(q, normalize(a).trim()))) return e.answer;

  // A technology by name ("Has she used PyTorch?"), before the broad topics.
  if (toolkit) {
    const cLang = has(q, 'c') && !/ c (est|etait) /.test(q);
    const tech = toolkit.find((t) => t.aliases.some((a) => (a === 'c' ? cLang : a.length > 1 && has(q, a))));
    if (tech) return tech.answer;
  }

  for (const t of TOPICS) if (t.keys.some((set) => set.every((w) => has(q, w)))) return pick(t, french);

  return null;
}

export function fallback(question) {
  const french = FRENCH.test(normalize(question));
  return french
    ? 'Je ne sais pas encore répondre à celle-ci 🙂 Je peux vous parler de ses projets, de ses études, de son expérience ou des technologies qu’elle utilise.'
    : 'I don’t know that one yet 🙂 I can tell you about her projects, her studies, her experience or the technologies she uses. Try “What is MoodScope?”';
}
