// Toolkit content: the single source of truth for both the 3D orbit system
// and the editorial grid.
//
// Every technology comes from the portfolio itself: the previous toolkit
// list, the experiences timeline or a project's own stack. "uses" describes
// only what the case studies say; where there is no project evidence yet the
// text is left as a visible placeholder for Aya to fill in.
// No proficiency levels, by design.
//
// projects: case-study slugs (#projects/<slug>). Body size in the 3D view
// grows with the number of projects, so evidence is visible at a glance.

export const PROJECT_NAMES = {
  mosquitovision: 'MosquitoVision AI',
  moodscope: 'MoodScope',
  pinkops: 'PINKOPS',
  brainconnect: 'BrainConnect',
  nood: 'NOOD',
  shifai: 'ShifAI',
  summarizer: 'AI Document Summarizer'
};

const ALL = ['mosquitovision', 'moodscope', 'pinkops', 'brainconnect', 'nood', 'shifai', 'summarizer'];
const TODO = (what) => `[To add: ${what}]`;

export const categories = [
  {
    id: 'languages',
    number: '01',
    name: 'Programming Languages',
    short: 'Languages',
    summary: 'The languages ideas are written in, with Python at the centre of the AI work.',
    orbit: 'The innermost orbit: everything else is reached through these.',
    techs: [
      { id: 'python', name: 'Python', what: 'A general-purpose language and the centre of the machine-learning ecosystem.', uses: 'Used across every project here: model training, FastAPI and Flask backends, data analysis, and the PINKOPS analysis with SciPy.', projects: ALL },
      { id: 'typescript', name: 'TypeScript', what: 'JavaScript with static types, for larger web applications.', uses: 'The MosquitoVision AI frontend, built with Next.js 15 and React 19.', projects: ['mosquitovision'] },
      { id: 'javascript', name: 'JavaScript', what: 'The language of the web, for interactive behaviour in the browser.', uses: 'The AI Document Summarizer’s HTML, CSS and JavaScript frontend.', projects: ['summarizer'] },
      { id: 'dart', name: 'Dart', what: 'The language behind Flutter, for cross-platform mobile apps.', uses: 'ShifAI, built with Flutter.', projects: ['shifai'] },
      { id: 'sql', name: 'SQL', what: 'The language for querying and structuring relational data.', uses: TODO('where you used SQL'), projects: [] },
      { id: 'c', name: 'C', what: 'Low-level programming, close to memory and hardware.', uses: TODO('where you used C'), projects: [] },
      { id: 'cpp', name: 'C++', what: 'Performance-oriented programming, and the language behind Arduino sketches.', uses: TODO('where you used C++'), projects: [] },
      { id: 'java', name: 'Java', what: 'Object-oriented programming, and the base for JavaFX desktop interfaces.', uses: TODO('where you used Java'), projects: [] }
    ]
  },
  {
    id: 'ml',
    number: '02',
    name: 'AI & Machine Learning',
    short: 'AI & ML',
    summary: 'Classical learning, clustering, embeddings and language models.',
    orbit: 'A slightly elliptical orbit around the languages.',
    techs: [
      { id: 'sklearn', name: 'Scikit-learn', what: 'Classical machine learning in Python: preprocessing, clustering, classification.', uses: 'PCA and StandardScaler in MoodScope; K-Means sentence clustering in the AI Document Summarizer.', projects: ['moodscope', 'summarizer'] },
      { id: 'kmeans', name: 'K-Means', what: 'A clustering algorithm that groups points around a set of centres.', uses: 'Written from scratch in NumPy for MoodScope’s mood clusters; used through scikit-learn in the Summarizer, where the most representative sentence of each cluster joins the summary.', projects: ['moodscope', 'summarizer'] },
      { id: 'pca', name: 'PCA', what: 'Principal component analysis: projecting data onto the directions of greatest variance.', uses: 'MoodScope’s feature pipeline and mood visualisations.', projects: ['moodscope'] },
      { id: 'mlp', name: 'Neural networks (MLP)', what: 'Fully connected networks that learn non-linear decision boundaries.', uses: 'A custom NumPy MLP (8 → 16 → 8 → 4) classifying moods in MoodScope; a small neural network for risk estimation in ShifAI.', projects: ['moodscope', 'shifai'] },
      { id: 'logreg', name: 'Logistic regression', what: 'A linear model for probabilities of a binary outcome.', uses: 'One of ShifAI’s risk models, trained in Python.', projects: ['shifai'] },
      { id: 'randomforest', name: 'Random Forest', what: 'An ensemble of decision trees, robust on tabular data.', uses: 'MosquitoVision AI’s environmental suitability model, built on GBIF records and NASA POWER data.', projects: ['mosquitovision'] },
      { id: 'word2vec', name: 'Word2Vec', what: 'Word embeddings that turn text into vectors.', uses: 'Document-specific embeddings (Gensim) in the AI Document Summarizer.', projects: ['summarizer'] },
      { id: 'nltk', name: 'NLTK', what: 'A Python toolkit for natural-language processing.', uses: 'Sentence tokenisation and Porter stemming in the AI Document Summarizer.', projects: ['summarizer'] },
      { id: 'llms', name: 'LLMs', what: 'Large language models, and the systems built around them.', uses: 'LLM-based tone analysis in NOOD: whether the delivery matches what is being said.', projects: ['nood'] }
    ]
  },
  {
    id: 'dl',
    number: '03',
    name: 'Deep Learning, Computer Vision & Speech',
    short: 'Deep learning',
    summary: 'Models that see and listen, and the frameworks they run on.',
    orbit: 'Bodies gather in three clusters: frameworks, vision and speech.',
    clusters: [
      ['pytorch', 'tensorflow'],
      ['cnn', 'yolo', 'unet', 'convnext', 'gradcam', 'vlm', 'opencv', 'mlkit', 'mediapipe'],
      ['whisper', 'wav2vec2', 'speechbrain', 'librosa']
    ],
    techs: [
      { id: 'pytorch', name: 'PyTorch', what: 'A deep-learning framework for building and training neural networks.', uses: 'Part of the Astrea concept at ActInSpace 2026.', projects: [], links: [{ label: 'Astrea · ActInSpace 2026', href: '#community' }] },
      { id: 'tensorflow', name: 'TensorFlow Lite', what: 'TensorFlow’s runtime for running trained models efficiently.', uses: 'NOOD’s emotion model.', projects: ['nood'] },
      { id: 'cnn', name: 'CNNs', what: 'Convolutional neural networks, the architecture behind most image models.', uses: 'MosquitoVision AI’s detection, segmentation and classification stages are all convolutional networks.', projects: ['mosquitovision'] },
      { id: 'yolo', name: 'YOLOv8n', what: 'A fast single-stage object detector.', uses: 'Finds mosquitoes in photographs in MosquitoVision AI (97.4% recall on the specified held-out set).', projects: ['mosquitovision'] },
      { id: 'unet', name: 'U-Net', what: 'An encoder–decoder network for pixel-level segmentation.', uses: 'Segments the mosquito in MosquitoVision AI.', projects: ['mosquitovision'] },
      { id: 'convnext', name: 'ConvNeXt-Tiny', what: 'A modern convolutional image classifier.', uses: 'Classifier V2: genus identification in MosquitoVision AI.', projects: ['mosquitovision'] },
      { id: 'gradcam', name: 'Grad-CAM', what: 'A method that shows which image regions drove a CNN’s decision.', uses: 'Explains every MosquitoVision AI classification.', projects: ['mosquitovision'] },
      { id: 'vlm', name: 'Vision-language models', what: 'Models that read images and text together.', uses: 'Extract structured clinical information from medical PDFs in BrainConnect, through Fireworks AI.', projects: ['brainconnect'] },
      { id: 'opencv', name: 'OpenCV', what: 'Image processing and computer-vision building blocks.', uses: TODO('where you used OpenCV'), projects: [] },
      { id: 'mlkit', name: 'Google ML Kit', what: 'Google’s on-device machine-learning APIs for mobile apps.', uses: 'Lab-report text recognition in ShifAI.', projects: ['shifai'] },
      { id: 'mediapipe', name: 'MediaPipe', what: 'Perception pipelines for pose, face and hand tracking.', uses: 'Body-language analysis in NOOD.', projects: ['nood'] },
      { id: 'whisper', name: 'Whisper', what: 'A speech-recognition model.', uses: 'Transcribes the speaker in NOOD.', projects: ['nood'] },
      { id: 'wav2vec2', name: 'wav2vec2', what: 'A self-supervised speech model, fine-tuned for tasks such as emotion recognition.', uses: 'Emotion recognition from the voice in NOOD.', projects: ['nood'] },
      { id: 'speechbrain', name: 'SpeechBrain', what: 'An open-source speech toolkit built on PyTorch.', uses: 'Named in NOOD’s vocal analysis work.', projects: ['nood'] },
      { id: 'librosa', name: 'librosa · pYIN', what: 'Audio analysis in Python; pYIN estimates pitch.', uses: 'Prosody analysis of speech delivery in NOOD.', projects: ['nood'] }
    ]
  },
  {
    id: 'frameworks',
    number: '04',
    name: 'Frameworks & Development',
    short: 'Frameworks',
    summary: 'What turns models into usable systems: APIs, web and mobile apps.',
    orbit: 'A wide, steeply inclined orbit.',
    techs: [
      { id: 'fastapi', name: 'FastAPI', what: 'A Python framework for typed web APIs.', uses: 'The backends of MosquitoVision AI, BrainConnect and NOOD.', projects: ['mosquitovision', 'brainconnect', 'nood'] },
      { id: 'flask', name: 'Flask', what: 'A lightweight Python web framework.', uses: 'The AI Document Summarizer’s backend, with login, history and settings.', projects: ['summarizer'] },
      { id: 'nextjs', name: 'Next.js', what: 'A React framework for web applications.', uses: 'MosquitoVision AI’s frontend (Next.js 15).', projects: ['mosquitovision'] },
      { id: 'react', name: 'React', what: 'A library for component-based interfaces.', uses: 'The MosquitoVision AI (React 19) and BrainConnect interfaces.', projects: ['mosquitovision', 'brainconnect'] },
      { id: 'vite', name: 'Vite', what: 'A fast build tool for web frontends.', uses: 'BrainConnect’s React frontend.', projects: ['brainconnect'] },
      { id: 'tailwind', name: 'Tailwind CSS', what: 'Utility-first CSS.', uses: 'Styling for MosquitoVision AI.', projects: ['mosquitovision'] },
      { id: 'flutter', name: 'Flutter', what: 'A cross-platform UI toolkit in Dart.', uses: 'The ShifAI app, in English, French and Arabic.', projects: ['shifai'] },
      { id: 'streamlit', name: 'Streamlit', what: 'A Python framework for data apps.', uses: 'MoodScope’s research application.', projects: ['moodscope'] },
      { id: 'supabase', name: 'Supabase', what: 'Hosted Postgres with authentication.', uses: 'Accounts and cloud synchronisation in ShifAI.', projects: ['shifai'] },
      { id: 'web', name: 'HTML & CSS', what: 'Structure and style for the web.', uses: 'The AI Document Summarizer’s responsive frontend, and this portfolio.', projects: ['summarizer'] },
      { id: 'deploy', name: 'Vercel · Hugging Face Spaces', what: 'Hosting for web frontends and ML demos.', uses: 'MosquitoVision AI’s deployment.', projects: ['mosquitovision'] },
      { id: 'javafx', name: 'JavaFX', what: 'A Java toolkit for desktop interfaces.', uses: TODO('where you used JavaFX'), projects: [] },
      { id: 'arduino', name: 'Arduino', what: 'Microcontroller prototyping, where code meets hardware.', uses: TODO('where you used Arduino'), projects: [] }
    ]
  },
  {
    id: 'data',
    number: '05',
    name: 'Data Science & Tools',
    short: 'Data & tools',
    summary: 'Numerical computing, data sources, visualisation and the everyday instruments.',
    orbit: 'A loose outer belt.',
    techs: [
      { id: 'numpy', name: 'NumPy', what: 'Numerical arrays and linear algebra in Python.', uses: 'MoodScope’s K-Means and MLP are written in NumPy; also used in the Summarizer.', projects: ['moodscope', 'summarizer'] },
      { id: 'scipy', name: 'SciPy', what: 'Scientific computing in Python.', uses: 'Part of the PINKOPS analysis.', projects: ['pinkops'] },
      { id: 'plotly', name: 'Plotly', what: 'Interactive charts.', uses: 'MoodScope’s visualisations.', projects: ['moodscope'] },
      { id: 'folium', name: 'Folium', what: 'Interactive maps from Python.', uses: 'The PINKOPS threat map.', projects: ['pinkops'] },
      { id: 'pymupdf', name: 'PyMuPDF', what: 'Fast PDF reading and rendering.', uses: 'PDF processing in BrainConnect and the AI Document Summarizer.', projects: ['brainconnect', 'summarizer'] },
      { id: 'sqlite', name: 'SQLite', what: 'An embedded SQL database.', uses: 'Storage in MosquitoVision AI and ShifAI.', projects: ['mosquitovision', 'shifai'] },
      { id: 'musicapis', name: 'Spotify & Last.fm APIs', what: 'Music data through Spotipy and pylast.', uses: 'MoodScope’s liked songs (read-only OAuth) and mood tags.', projects: ['moodscope'] },
      { id: 'geodata', name: 'GBIF · NASA POWER', what: 'Biodiversity occurrence records and climate data.', uses: 'MosquitoVision AI’s environmental suitability model.', projects: ['mosquitovision'] },
      { id: 'airodump', name: 'Airodump-ng', what: '802.11 wireless capture.', uses: 'Wireless monitoring in PINKOPS.', projects: ['pinkops'] },
      { id: 'kali', name: 'Kali Linux', what: 'A Linux distribution for security testing.', uses: 'The PINKOPS environment.', projects: ['pinkops'] },
      { id: 'git', name: 'Git & GitHub', what: 'Version control and collaboration.', uses: 'Every project with a public repository.', projects: ['mosquitovision', 'moodscope', 'brainconnect', 'nood', 'shifai', 'summarizer'] },
      { id: 'pytest', name: 'Pytest', what: 'Python’s testing framework.', uses: TODO('where you used Pytest'), projects: [] },
      { id: 'matlab', name: 'MATLAB', what: 'Numerical computing and matrix-based experimentation.', uses: TODO('where you used MATLAB'), projects: [] },
      { id: 'vscode', name: 'VS Code', what: 'The everyday editor.', uses: TODO('anything worth saying about your setup'), projects: [] }
    ]
  }
];

// Monochrome logos (images/icons/<name>.svg, from Simple Icons) for the
// technologies that have a recognisable mark.
export const LOGOS = {
  python: 'python', typescript: 'typescript', javascript: 'javascript', dart: 'dart', c: 'c', cpp: 'cplusplus', java: 'openjdk',
  sklearn: 'scikitlearn', pytorch: 'pytorch', tensorflow: 'tensorflow', opencv: 'opencv',
  fastapi: 'fastapi', flask: 'flask', nextjs: 'nextdotjs', react: 'react', vite: 'vite', tailwind: 'tailwindcss',
  flutter: 'flutter', streamlit: 'streamlit', supabase: 'supabase', deploy: 'vercel', arduino: 'arduino',
  numpy: 'numpy', scipy: 'scipy', plotly: 'plotly', sqlite: 'sqlite', kali: 'kalilinux', git: 'github', pytest: 'pytest', vscode: 'visualstudiocode'
};

export const techById = new Map();
categories.forEach((cat) => cat.techs.forEach((tech) => techById.set(tech.id, Object.assign(tech, { category: cat.id, logo: LOGOS[tech.id] || null }))));
