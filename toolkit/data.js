// Toolkit content: the single source of truth for the neural-universe section.
// Every technology and project here appears elsewhere on the portfolio
// (the previous toolkit list, the experiences timeline or the project list).
// Connections are either factual library/language relationships or links
// backed by a project's own technology tags.

export const layers = [
  {
    id: 'foundations',
    number: '01',
    name: 'Foundations',
    role: 'Input layer',
    summary: 'The instruments underneath the work: version control, the editor, testing, numerical computing and hardware.',
    core: null,
    nodes: ['git', 'vscode', 'pytest', 'matlab', 'arduino']
  },
  {
    id: 'programming',
    number: '02',
    name: 'Programming',
    role: 'Hidden layer',
    summary: 'The languages ideas are written in, with Python at the centre of the AI work.',
    core: 'python',
    nodes: ['python', 'c', 'cpp', 'java', 'dart', 'sql', 'javascript']
  },
  {
    id: 'intelligence',
    number: '03',
    name: 'Intelligence',
    role: 'Hidden layer',
    summary: 'Learning systems: classical machine learning, deep learning, embeddings and language models.',
    core: 'pytorch',
    nodes: ['pytorch', 'tensorflow', 'sklearn', 'cnn', 'word2vec', 'llms']
  },
  {
    id: 'perception',
    number: '04',
    name: 'Perception',
    role: 'Hidden layer',
    summary: 'Models and libraries that let systems see and listen: computer vision and speech.',
    core: 'opencv',
    nodes: ['opencv', 'mediapipe', 'mlkit', 'whisper', 'speechbrain']
  },
  {
    id: 'engineering',
    number: '05',
    name: 'Engineering',
    role: 'Hidden layer',
    summary: 'Frameworks and libraries that turn models into usable systems: APIs, apps, interfaces and analysis.',
    core: 'flask',
    nodes: ['flask', 'flutter', 'streamlit', 'javafx', 'web', 'scipy', 'folium']
  },
  {
    id: 'applications',
    number: '06',
    name: 'Applications',
    role: 'Output layer',
    summary: 'Where the layers before become real work: internships, hackathons, research and products in progress.',
    core: null,
    nodes: ['tigr', 'nood', 'brainconnect', 'pinkops', 'astrea', 'shifai', 'mosquito']
  }
];

export const nodes = {
  // 01 · Foundations
  git: { name: 'Git & GitHub', description: 'Version control and collaboration: where projects are tracked, shared and published.' },
  vscode: { name: 'VS Code', description: 'The everyday editor for writing, running and debugging code.' },
  pytest: { name: 'Pytest', description: 'Python’s testing framework, for checking that code behaves as intended.' },
  matlab: { name: 'MATLAB', description: 'Numerical computing and matrix-based experimentation.' },
  arduino: { name: 'Arduino', description: 'Microcontroller prototyping, programmed in C/C++, where code meets physical hardware.' },

  // 02 · Programming
  python: { name: 'Python', description: 'The language the rest of the AI stack is reached through: the learning frameworks, vision tools and web frameworks in this network all live in its ecosystem.' },
  c: { name: 'C', description: 'Low-level programming, close to memory and hardware.' },
  cpp: { name: 'C++', description: 'Performance-oriented programming, and the language behind Arduino sketches.' },
  java: { name: 'Java', description: 'Object-oriented programming, and the base for JavaFX desktop interfaces.' },
  dart: { name: 'Dart', description: 'The language behind Flutter, for cross-platform mobile apps.' },
  sql: { name: 'SQL', description: 'Querying and structuring relational data.' },
  javascript: { name: 'JavaScript', description: 'The language of the web, for interactive behaviour in the browser.' },

  // 03 · Intelligence
  pytorch: { name: 'PyTorch', description: 'Deep learning framework for building and training neural networks. Whisper and SpeechBrain are both built on it.' },
  tensorflow: { name: 'TensorFlow', description: 'Deep learning framework for building, training and deploying neural networks.' },
  sklearn: { name: 'Scikit-learn', description: 'Classical machine learning in Python: classification, regression and clustering.' },
  cnn: { name: 'CNN', description: 'Convolutional neural networks, the architecture behind modern image classification.' },
  word2vec: { name: 'Word2Vec', description: 'Word embeddings that turn text into vectors, used for extractive summarization at Tig’R.' },
  llms: { name: 'LLMs', description: 'Large language models, and the systems that can be built around them.' },

  // 04 · Perception
  opencv: { name: 'OpenCV', description: 'Image processing and computer-vision building blocks.' },
  mediapipe: { name: 'MediaPipe', description: 'Perception pipelines for pose, face and hand tracking, part of NOOD’s body-language analysis.' },
  mlkit: { name: 'Google ML Kit', description: 'Google’s on-device machine learning APIs for mobile apps.' },
  whisper: { name: 'Whisper', description: 'A speech-recognition model, part of NOOD’s voice analysis.' },
  speechbrain: { name: 'SpeechBrain', description: 'An open-source speech toolkit built on PyTorch, part of NOOD’s voice analysis.' },

  // 05 · Engineering
  flask: { name: 'Flask', description: 'A lightweight Python web framework: the REST API behind the Tig’R summarization pipeline.' },
  flutter: { name: 'Flutter', description: 'Cross-platform UI toolkit in Dart, the base of the ShifAI mobile app concept.' },
  streamlit: { name: 'Streamlit', description: 'A Python framework for turning data and model scripts into interactive apps.' },
  javafx: { name: 'JavaFX', description: 'A Java toolkit for desktop interfaces.' },
  web: { name: 'HTML & CSS', description: 'Structure and style for the web, including this portfolio.' },
  scipy: { name: 'SciPy', description: 'Scientific computing in Python, used for signal analysis in PINKOPS.' },
  folium: { name: 'Folium', description: 'Interactive maps from Python, used for PINKOPS’s geospatial signal mapping.' },

  // 06 · Applications
  tigr: {
    kind: 'project',
    name: 'Tig’R Summarizer',
    meta: 'AI Development Intern · Tig’R · 2026',
    description: 'An automated summarization pipeline for PDF, DOCX and TXT documents, using extractive summarization with Word2Vec and K-Means, served through a Flask REST API and a client frontend.',
    builtWith: ['NLP', 'Word2Vec', 'K-Means', 'Flask REST'],
    href: '#experiences'
  },
  nood: {
    kind: 'project',
    name: 'NOOD',
    meta: 'Public speaking coach · STARTECH Incubator · 2026',
    description: 'An AI public-speaking coach exploring vocal pitch and body-language analysis, including adapting acoustic voice models for Moroccan Darija.',
    builtWith: ['Whisper', 'SpeechBrain', 'MediaPipe', 'Darija fine-tuning'],
    href: '#experiences'
  },
  brainconnect: {
    kind: 'project',
    name: 'BrainConnect',
    meta: '3rd place · AMD Developer Hackathon Act II',
    description: 'Medical document parsing and neurological visual analysis using Fireworks AI multimodal vision models.',
    builtWith: ['Fireworks AI', 'Vision models', 'Python'],
    href: '#projects'
  },
  pinkops: {
    kind: 'project',
    name: 'PINKOPS',
    meta: 'Wireless security · UEMF · Nov 2025',
    description: 'Rogue Wi-Fi access-point detection through real-time 802.11 beacon analysis, paired with geospatial signal triangulation mapping.',
    builtWith: ['Airodump-ng', 'Folium', 'SciPy'],
    href: '#projects'
  },
  astrea: {
    kind: 'project',
    name: 'Astrea',
    meta: 'Space · ActInSpace 2025',
    description: 'A satellite AI cyberdefense telemetry concept, developed by a team of three during a 48-hour sprint.',
    builtWith: ['Satellite defense', 'PyTorch', 'Telemetry AI'],
    href: '#projects'
  },
  shifai: {
    kind: 'project',
    name: 'ShifAI',
    meta: 'In progress · Mobile health',
    description: 'A mobile health-tracking app concept addressing insulin resistance with prescription OCR, HOMA-IR computation and biomarker trends.',
    builtWith: ['Flutter', 'OCR', 'Health tech'],
    href: '#projects'
  },
  mosquito: {
    kind: 'project',
    name: 'Mosquito ID CNN',
    meta: 'Research · Computer vision',
    description: 'An entomological image-classification pipeline exploring convolutional neural networks for micro-scale vector species detection.',
    builtWith: ['CNN', 'Deep learning', 'OpenCV'],
    href: '#projects'
  }
};

// Undirected relationships; the graph orders each one from the earlier layer to the later one.
export const connections = [
  // Tooling → languages (factual)
  ['arduino', 'cpp'],
  ['pytest', 'python'],

  // Languages → libraries and frameworks (factual)
  ['python', 'pytorch'],
  ['python', 'tensorflow'],
  ['python', 'sklearn'],
  ['python', 'opencv'],
  ['python', 'flask'],
  ['python', 'streamlit'],
  ['python', 'scipy'],
  ['dart', 'flutter'],
  ['java', 'javafx'],
  ['javascript', 'web'],

  // Frameworks → models built on them (factual)
  ['pytorch', 'whisper'],
  ['pytorch', 'speechbrain'],

  // Technologies → projects (from each project's own tags)
  ['python', 'brainconnect'],
  ['pytorch', 'astrea'],
  ['cnn', 'mosquito'],
  ['opencv', 'mosquito'],
  ['cnn', 'opencv'],
  ['word2vec', 'tigr'],
  ['flask', 'tigr'],
  ['whisper', 'nood'],
  ['speechbrain', 'nood'],
  ['mediapipe', 'nood'],
  ['flutter', 'shifai'],
  ['scipy', 'pinkops'],
  ['folium', 'pinkops']
];
