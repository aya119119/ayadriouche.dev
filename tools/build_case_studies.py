# Builds the Projects directory and the seven case-study rooms in index.html.
#
#   python tools/build_case_studies.py
#
# Edit the content below, run the script, and it rewrites the regions of
# index.html between these markers (nothing else is touched):
#   <!-- PROJECT INDEX:START --> … <!-- PROJECT INDEX:END -->
#   <!-- CASE STUDIES:START --> … <!-- CASE STUDIES:END -->
#
# Content integrity: every statement comes from Aya's own project
# descriptions or from facts already published on the portfolio. Anything
# unknown is a visible "[To add: …]" placeholder, never an estimate.
#
# Strings are written as HTML already (entities, <em> …).

import pathlib
import re
import sys

GH = 'https://github.com/'
ROOT = pathlib.Path(__file__).resolve().parent.parent
INDEX = ROOT / 'index.html'


def todo(what):
    return f'<span class="placeholder">[To add: {what}]</span>'


projects = [
  {
    'slug': 'mosquitovision', 'name': 'MosquitoVision AI',
    'domain': 'Computer vision · Public-health surveillance',
    'keys': ['YOLOv8n', 'U-Net', 'ConvNeXt-Tiny', 'Random Forest', 'FastAPI'],
    'problem_line': 'Knowing which mosquitoes are present, and where to look, takes expertise and scattered data.',
    'lede': 'An integrated visual and environmental intelligence platform for mosquito surveillance: it identifies mosquitoes in photographs, maps where they have been recorded, and points to areas where more surveillance could be informative.',
    'facts': [('When', '2026 – present')],
    'repo': GH + 'aya119119/MosquitoVision-AI',
    'problem': 'Mosquito surveillance depends on two things: knowing which mosquitoes are present, and knowing where to look. Identifying a specimen to genus usually takes a trained eye, and occurrence records, environmental conditions and weather sit in separate sources that are hard to read together.',
    'why': 'Mosquitoes of the genera <em>Aedes</em>, <em>Anopheles</em> and <em>Culex</em> transmit diseases such as dengue, malaria and West Nile virus. Surveillance effort is limited, so tools that help identify specimens and show where conditions suit a genus can help decide where that effort goes.',
    'built_intro': 'A web platform organised in three stages:',
    'built': [
      ('See', 'Mosquito detection, segmentation and genus identification from photographs, with Grad-CAM explanations of what the classifier looked at.'),
      ('Understand', 'Interactive geographical exploration of mosquito records, environmental suitability and weather.'),
      ('Anticipate', 'Highlights areas where additional surveillance could be informative.'),
    ],
    'approach': [
      'A photograph passes through a pipeline of specialised models: YOLOv8n finds the mosquito, U-Net segments it, and a ConvNeXt-Tiny classifier (Classifier V2) identifies the genus, with Grad-CAM showing which regions of the image drove the decision.',
      'Separately, a Random Forest built on GBIF occurrence records and NASA POWER environmental data estimates environmental suitability, explored on an interactive map. A FastAPI backend with SQLite serves a Next.js 15 and React 19 frontend.',
    ],
    'pipeline': [
      ('Photograph', ['Uploaded image']),
      ('Detect', ['YOLOv8n']),
      ('Segment', ['U-Net']),
      ('Classify', ['ConvNeXt-Tiny Classifier V2', 'Grad-CAM explanation']),
      ('Map', ['Random Forest suitability', 'GBIF records · NASA POWER']),
    ],
    'stack': [
      ('Frontend', ['Next.js 15', 'React 19', 'TypeScript', 'Tailwind']),
      ('Backend', ['FastAPI', 'SQLite']),
      ('Models', ['YOLOv8n', 'U-Net', 'ConvNeXt-Tiny', 'Grad-CAM', 'Random Forest']),
      ('Data', ['GBIF', 'NASA POWER', 'Mosquito Alert']),
      ('Deployment', ['Vercel', 'Hugging Face Spaces']),
    ],
    'contribution': '',
    'decisions': [
      ('Audit the data before trusting it.', 'An audit of the original 3,000-image dataset found only 645 independent photographs.'),
      ('A pipeline of specialised models.', 'Detection (YOLOv8n), segmentation (U-Net) and genus classification (ConvNeXt-Tiny) are separate stages, each evaluated on its own.'),
      ('Explain every classification.', 'Grad-CAM shows which regions of the image drove the classifier’s decision.'),
      ('Test the suitability model where it hasn’t been.', 'The <em>Aedes</em> environmental model was compared with baselines on new regions and later years, not only on the data it was fitted to.'),
    ],
    'metrics': [
      ('97.4%', 'Detection recall', 'YOLOv8n, on the specified held-out set'),
      ('77.1%', 'Balanced accuracy', 'Classifier V2, on Mosquito Alert test crops'),
      ('0.890', 'Dice score', 'U-Net, against mostly unchecked SAM 2 masks'),
      ('645', 'Independent photos', 'found in the original 3,000-image dataset'),
    ],
    'results_text': ['The <em>Aedes</em> environmental suitability model performed better than both baselines on new regions and later years.'],
    'limits': [
      '<em>Anopheles</em> and <em>Culex</em> suitability maps are unreliable.',
      'Classifier V2 is weak on <em>Anopheles</em> (38.5% on 13 test crops), and accuracy drops to about 46% on the other dataset.',
      'Segmentation agreement with SAM 2 masks is not the same as accuracy against ground truth.',
      'No expert has verified the outputs yet.',
      'The platform does not diagnose diseases or predict outbreaks.',
    ],
    'media': [
      ('globe', 'MosquitoVision — globe start page with GBIF mosquito records', '1400 / 875', 'wide'),
      ('map', 'MosquitoVision — explore map: why an area may suit mosquitoes', '1400 / 1204', ''),
      ('pipeline', 'MosquitoVision — photo analysis step by step', '1100 / 1843', ''),
    ],
  },
  {
    'slug': 'moodscope', 'demo': 'A walk through the app.', 'name': 'MoodScope',
    'domain': 'Machine learning research · Music',
    'keys': ['NumPy', 'Custom K-Means', 'Custom MLP', 'Streamlit'],
    'problem_line': 'Music libraries are organised by artist and genre, but people often choose by mood.',
    'lede': 'A music intelligence research system that sorts a listener’s liked songs into four moods, combining unsupervised clustering with a supervised neural network, both written from scratch in NumPy.',
    'facts': [('When', '2026'), ('Songs', 'Up to about 200 liked songs'), ('Demo', '<a href="https://aya119119-moodscope.streamlit.app" target="_blank" rel="noopener">Streamlit app</a> (whitelisted accounts)')],
    'repo': GH + 'aya119119/moodscope',
    'problem': 'Streaming libraries are organised by artist, album and genre, but people often choose music by mood. A personal library of liked songs carries no mood structure of its own.',
    'why': 'Mood is a natural way to explore music, and it makes a clear testbed for comparing unsupervised and supervised learning on the same songs, then explaining both in plain terms.',
    'built_intro': 'A Streamlit research application that:',
    'built': [
      ('Connects', 'Read-only Spotify sign-in (OAuth) and retrieval of the listener’s liked songs.'),
      ('Tags', 'Mood and genre tags for each track from Last.fm.'),
      ('Learns', 'Groups songs with a custom K-Means and classifies them into Hype, Happy, Chill and Sad with a custom NumPy MLP (8 → 16 → 8 → 4).'),
      ('Explains', 'Mood visualisations, waveforms and spectrograms, and an interactive research-paper section that walks through the algorithms.'),
    ],
    'approach': [
      'Liked songs come from Spotify through read-only OAuth, and mood and genre tags from Last.fm. Mood feature vectors, including synthetic augmentation, are scaled with StandardScaler and projected with PCA.',
      'A K-Means written in NumPy groups the songs, and a NumPy MLP (8 → 16 → 8 → 4) classifies them into Hype, Happy, Chill and Sad. Cluster quality is measured with Silhouette Score and the Davies-Bouldin index.',
    ],
    'pipeline': [
      ('Data', ['Spotify liked songs', 'Last.fm tags']),
      ('Features', ['Mood vectors', 'StandardScaler', 'PCA']),
      ('Unsupervised', ['Custom K-Means']),
      ('Supervised', ['Custom MLP 8 → 16 → 8 → 4']),
      ('Evaluate', ['Silhouette Score', 'Davies-Bouldin']),
    ],
    'provenance': [
      ('Spotify', 'Real', 'The listener’s liked songs, through read-only OAuth.'),
      ('Last.fm', 'Real', 'Mood and genre tags for each track.'),
      ('Mood vectors', 'Partly synthetic', 'Feature vectors constructed for the models, including synthetic augmentation.'),
    ],
    'stack': [
      ('Interface', ['Streamlit', 'Plotly']),
      ('Learning', ['NumPy', 'Custom K-Means', 'Custom MLP', 'Scikit-learn PCA', 'StandardScaler']),
      ('Data access', ['Spotipy', 'pylast']),
    ],
    'contribution': '',
    'decisions': [
      ('Write the models from scratch.', 'K-Means and the MLP are implemented in NumPy; scikit-learn is used only for PCA and feature scaling.'),
      ('Compare two kinds of learning.', 'Unsupervised clustering and a supervised classifier work on the same songs and the same four moods.'),
      ('Measure the clusters.', 'Cluster quality is assessed with two internal metrics, Silhouette Score and the Davies-Bouldin index.'),
    ],
    'metrics': [],
    'results_text': ['Silhouette Score and the Davies-Bouldin index are computed for k = 2 to 8. The app keeps four moods (k = 4) for the classification, although both metrics score k = 2 best (Silhouette 0.745, Davies-Bouldin 0.424). Every step is explained in the app’s research-paper section.'],
    'limits': [
      'The mood vectors include synthetic augmentation, so results should be read as describing those constructed features.',
      'Spotify access is limited to manually whitelisted accounts while the app is in Spotify’s Development Mode.',
    ],
    'media': [
      ('pca', 'MoodScope — PCA map of the songs', '1600 / 806', 'wide'),
      ('clusters', 'MoodScope — cluster evaluation for k = 2 to 8', '1600 / 806', ''),
      ('paper', 'MoodScope — research-paper section: data acquisition', '1600 / 806', ''),
    ],
  },
  {
    'slug': 'pinkops', 'demo': 'A walk through the project.', 'name': 'PINKOPS',
    'subtitle': 'Wireless Security Detection System',
    'domain': 'Cybersecurity · Wireless networks',
    'keys': ['Airodump-ng', 'Trilateration', 'Folium'],
    'problem_line': 'Rogue Wi-Fi access points are hard to spot, and harder to locate.',
    'lede': 'A collaborative cybersecurity project that identifies suspicious wireless access points and visualises where potential threats are located.',
    'facts': [('Context', 'UEMF'), ('When', 'Nov 2025'), ('Team', 'Five members')],
    'repo': '',
    'problem': 'A rogue access point can imitate a legitimate network or sit quietly next to one. From a list of network names, it is hard to tell which transmitters are suspicious, and harder still to know where they are.',
    'why': 'Devices on campus and public networks often connect automatically, so a malicious access point can intercept traffic from many users. Locating it physically is part of removing it.',
    'built_intro': 'An automated, end-to-end pipeline, from radio signals to a map of threats:',
    'built': [
      ('Capture', 'Passive 802.11 scanning with airodump-ng on Kali Linux and high-gain Alfa adapters in monitor mode, from five positions on the UEMF campus, live or from saved CSV files.'),
      ('Clean', 'A Python ETL step that reads the airodump-ng CSV files, keeps BSSID, SSID, signal strength, channel and security type, and handles hidden networks and malformed entries.'),
      ('Score', 'Detection rules give each access point a risk score from 0 to 100, in five levels from minimal to critical.'),
      ('Locate', 'Trilateration estimates where each transmitter is physically.'),
      ('Report', 'A colour-coded terminal view, an interactive Folium map with the threat score of each access point, and a JSON export.'),
    ],
    'approach': [
      'Scanning is passive, so the system listens without announcing itself to an attacker or disturbing the network. Each scanner turns signal strength into a distance with a path-loss model, distance = 10^((TX power − RSSI) / (10 × path-loss exponent)), and SciPy’s minimize finds the position that best fits the distances from all five scanners.',
      'Detection rules: known campus equipment is whitelisted by vendor prefix; the same network name broadcast by a different vendor is flagged as a possible evil twin; open or WEP networks using the campus name raise a critical alert; and names such as “free” or “honeypot” add suspicion.',
    ],
    'pipeline': [
      ('Capture', ['airodump-ng', 'Kali Linux', '5 campus positions']),
      ('Clean', ['Python ETL', 'Pandas']),
      ('Score', ['Detection rules', 'Risk score 0–100']),
      ('Locate', ['Path-loss distance', 'SciPy trilateration']),
      ('Report', ['Folium map', 'JSON export']),
    ],
    'stack': [
      ('Environment', ['Kali Linux', 'airodump-ng', 'Alfa adapters (monitor mode)']),
      ('Analysis', ['Python 3', 'Pandas', 'NumPy', 'SciPy']),
      ('Visualisation', ['Folium']),
    ],
    'team': ['Zahira Boulanouar', 'Salma El Messoussi', 'Aicha Zouine', 'Rabab Agoujim', 'Aya Driouche'],
    'contribution': '',
    'decisions': [
      ('Listen, don’t probe.', 'Passive scanning keeps the tool invisible to attackers and leaves the network undisturbed.'),
      ('Locate, not only detect.', 'Trilateration from several scanners turns a suspicious name in a list into a place on the campus map.'),
      ('Practice without hardware.', 'A test mode runs the whole pipeline on built-in example data, and stopping a scan saves the data and releases the Wi-Fi card cleanly.'),
    ],
    'metrics': [],
    'results_text': [],
    'limits': ['Next step: a database to follow devices over time.'],
    'media': [
      ('interface', 'PINKOPS — campus threat map with one access point’s details', '1600 / 806', 'wide'),
      ('map', 'PINKOPS — access points on the campus satellite map', '1600 / 806', ''),
      ('capture', 'PINKOPS — risk, location and signal details for an access point', '1600 / 806', ''),
    ],
  },
  {
    'slug': 'picturealive', 'name': 'Picture Alive AI',
    'domain': 'Multimodal AI · Vision and speech',
    'keys': ['Gemma 4', 'Kokoro-82M', 'FastAPI', 'AMD ROCm'],
    'problem_line': 'A photo says a lot, but not to everyone, and not out loud.',
    'lede': 'A multimodal platform that turns a photograph into a spoken explanation: it describes what is in the image, writes a narration for the chosen purpose, and reads it aloud.',
    'facts': [('Context', 'AMD Developer Hackathon Act II · participant'), ('When', 'July 2026')],
    'repo': GH + 'Poppenspel-Advies/picture-alive-ai',
    'problem': 'Images carry information that not everyone can reach: a person with low vision cannot see the scene, a visitor in front of a monument may not know its story, and a student may not know what to look for.',
    'why': 'Turning an image into clear spoken explanation makes visual content accessible, and serves learning, tourism and storytelling from the same photo.',
    'built_intro': 'A web platform with five modes, each with its own prompts:',
    'built': [
      ('Education', 'An image explained as a lesson, with quiz questions.'),
      ('Accessibility', 'A detailed spoken description for someone who cannot see the image: objects, people, distances and directions.'),
      ('Heritage &amp; tourism', 'A landmark or artwork narrated like an audio guide.'),
      ('Digital world &amp; content creation', 'Narrations and stories for products, scenes and creative content.'),
      ('Voice', 'Every text can be turned into speech and downloaded as audio.'),
    ],
    'approach': [
      'An uploaded photo (JPEG or PNG, up to 10 MB) goes to a FastAPI backend. Gemma 4 first analyses the image, then writes a mode-specific text from that analysis; the text streams back to the page as it is written (server-sent events).',
      'Kokoro-82M, a small open text-to-speech model running locally with AMD Radeon GPU acceleration through ROCm, turns the text into a WAV narration.',
    ],
    'pipeline': [
      ('Upload', ['Photo · JPEG or PNG']),
      ('See', ['Gemma 4 vision analysis']),
      ('Write', ['Mode-specific text', 'Streamed (SSE)']),
      ('Speak', ['Kokoro-82M text-to-speech', 'AMD ROCm']),
      ('Output', ['Narration · WAV audio']),
    ],
    'stack': [
      ('Backend', ['Python 3.12', 'FastAPI', 'Server-sent events']),
      ('Models', ['Gemma 4 (gemma-4-26b-a4b-it)', 'Kokoro-82M']),
      ('Hardware', ['AMD Radeon', 'ROCm']),
      ('Testing', ['pytest']),
    ],
    'contribution': '',
    'decisions': [
      ('Look first, then write.', 'Each request makes two model calls: a visual analysis of the image, then the narration written from that analysis for the chosen mode.'),
      ('One image, five purposes.', 'The same photo can become a lesson, an accessibility description, an audio guide or a story, depending on the mode.'),
      ('A small local voice.', 'Text-to-speech runs on Kokoro-82M locally, accelerated on an AMD GPU, instead of a paid cloud voice.'),
    ],
    'metrics': [],
    'results_text': ['Built during the AMD Developer Hackathon Act II as participants. A demo video is on YouTube: <a href="https://www.youtube.com/watch?v=_9gH0ES8FBw" target="_blank" rel="noopener">watch the demo</a>.'],
    'limits': [],
    'media': [
      ('heritage', 'Picture Alive AI — heritage and tourism mode', '1347 / 669', 'wide'),
      ('access', 'Picture Alive AI — accessibility mode', '1351 / 675', ''),
      ('architecture', 'Picture Alive AI — architecture diagram', '2000 / 1414', ''),
    ],
  },
  {
    'slug': 'nood', 'demo': 'A walk through NOOD.', 'name': 'NOOD',
    'subtitle': 'AI Presentation Coach',
    'domain': 'Multimodal AI · Speech and vision',
    'keys': ['MediaPipe', 'Whisper', 'wav2vec2', 'LLM tone analysis'],
    'problem_line': 'Practising a presentation alone gives no feedback at all.',
    'lede': 'A multimodal AI system that analyses a presentation video for body language, speech delivery and tone–content alignment, then returns a score, a grade and coaching feedback.',
    'award': 'STARTECH Incubator · 3rd edition',
    'award_neutral': True,
    'facts': [('Context', 'STARTECH Incubator · 3rd edition'), ('When', '2026')],
    'repo': GH + 'kdeeey/NOOD-',
    'problem': 'Feedback on presenting usually depends on a coach or an audience, arrives after the fact and is hard to make specific. Practising alone gives no feedback at all.',
    'why': 'Presenting well matters in study, work and pitching. Specific, repeatable feedback on body, voice and message lets people practise on their own.',
    'built_intro': 'A system that evaluates three dimensions of a presentation video:',
    'built': [
      ('Body language', 'Body-language analysis with MediaPipe.'),
      ('Speech delivery', 'Whisper speech recognition, with prosody analysis through librosa and pYIN.'),
      ('Tone–content fit', 'LLM-based tone analysis of whether the delivery matches what is being said.'),
      ('Feedback', 'An interactive frontend with a video timeline, scores and coaching suggestions.'),
    ],
    'approach': [
      'A FastAPI backend analyses the video along three dimensions: body language with MediaPipe; speech delivery with Whisper transcription and prosody from librosa and pYIN; and emotion and tone with a TensorFlow Lite emotion model, wav2vec2 emotion recognition and LLM-based tone analysis.',
      'The three dimension scores are weighted into an overall score and grade, returned with coaching feedback as a JSON report and shown on an interactive video timeline.',
    ],
    'pipeline': [
      ('Input', ['Presentation video']),
      ('Body', ['MediaPipe']),
      ('Speech', ['Whisper', 'librosa · pYIN prosody']),
      ('Emotion &amp; tone', ['TensorFlow Lite emotion model', 'wav2vec2 emotion recognition', 'LLM tone analysis']),
      ('Report', ['Weighted score', 'Grade · coaching', 'JSON report']),
    ],
    'weights': [('Speech', 40), ('Body language', 30), ('Tone–content fit', 30)],
    'stack': [
      ('Backend', ['FastAPI']),
      ('Vision', ['MediaPipe', 'TensorFlow Lite']),
      ('Audio &amp; speech', ['Whisper', 'librosa', 'pYIN', 'wav2vec2']),
      ('Language', ['LLM-based tone analysis']),
    ],
    # A team project: no individual roles or parts are claimed.
    'built_title': 'What we built', 'contribution_title': 'The team',
    'contribution': 'NOOD is a team project. We built it together, bringing machine learning and AI to speech, body language and tone, and I’m proud to have been part of it.',
    'decisions': [
      ('Three separate dimensions.', 'Body language, speech delivery and tone–content alignment are scored separately before being combined.'),
      ('Explicit weighting.', 'The overall score weights speech at 40%, body language at 30% and tone–content fit at 30%.'),
      ('Machine-readable results.', 'Every analysis produces a JSON report alongside the score, grade and coaching feedback.'),
    ],
    'metrics': [],
    'results_text': ['Each analysis returns a JSON report with an overall score, a grade and coaching feedback, shown on an interactive video timeline.', 'Developed within the STARTECH Incubator (3rd edition).'],
    'limits': [],
    'media': [
      ('dashboard', 'NOOD — starting a new analysis', '1237 / 687', 'wide'),
      ('report', 'NOOD — session history and scores (sample data)', '1281 / 835', 'wide'),
    ],
  },
  {
    'slug': 'shifai', 'name': 'ShifAI',
    'domain': 'Mobile health · Machine learning',
    'keys': ['Flutter', 'Logistic regression', 'Neural network', 'Supabase'],
    'problem_line': 'Insulin resistance and prediabetes develop quietly, and lab values mean little without explanation.',
    'lede': 'A multilingual health-awareness app focused on insulin-resistance and prediabetes risk indicators, available in English, French and Arabic.',
    'facts': [('When', '2026 – present')],
    'repo': GH + 'Rabaaab/ShifAI-',
    'problem': 'Insulin resistance and prediabetes usually develop without obvious symptoms. Lab values that could point to them, such as fasting glucose and insulin, mean little without an explanation.',
    'why': 'Prediabetes can progress to type 2 diabetes. Understanding risk indicators early, in your own language and with food guidance that fits local habits, is the first step towards changing them.',
    'built_intro': 'A Flutter app that brings together:',
    'built': [
      ('Risk estimation', 'Logistic regression and a small neural network, trained in Python, as a basic model and a lab model.'),
      ('HOMA-IR', 'Calculation of the HOMA-IR insulin-resistance index.'),
      ('Lab reports', 'On-device text recognition on lab-report photos with Google ML Kit; values can be checked and edited before saving.'),
      ('Daily life', 'Health trends and history, Moroccan food guidance and activity tracking.'),
      ('Languages', 'English, French and Arabic.'),
      ('Accounts', 'Supabase authentication and cloud synchronisation, with a local encrypted record cache.'),
    ],
    'approach': [
      'Logistic regression and a small neural network, trained in Python on NHANES data, provide a basic model and a lab model, each evaluated separately. The Flutter app adds the HOMA-IR calculation, lab-report text recognition with Google ML Kit, trends, food guidance and activity tracking.',
      'Records are kept in a local encrypted cache and synchronised through Supabase, which also handles authentication.',
    ],
    'pipeline': [
      ('Training', ['Python', 'NHANES data']),
      ('Models', ['Logistic regression', 'Small neural network']),
      ('In the app', ['Risk estimation', 'HOMA-IR', 'Lab-report text recognition']),
      ('History', ['Trends', 'Encrypted local cache', 'Supabase sync']),
    ],
    'stack': [
      ('App', ['Flutter', 'Dart', 'Google ML Kit']),
      ('Models', ['Python', 'Logistic regression', 'Neural network']),
      ('Data &amp; accounts', ['Supabase', 'Row-Level Security', 'AES-GCM encrypted local cache', 'Secure storage']),
    ],
    'contribution': '',
    'decisions': [
      ('Two models.', 'A basic model and a lab model, evaluated separately.'),
      ('Awareness, not diagnosis.', 'The app presents risk indicators to inform; it is not a diagnostic device.'),
      ('Records stay usable offline.', 'A local encrypted cache sits alongside Supabase cloud synchronisation.'),
      ('Experiments stay out until ready.', 'An experimental skin-photo model exists but is not integrated into the app.'),
    ],
    'metrics': [
      ('0.802', 'Basic model · AUC', 'cross-validated'),
      ('0.869', 'Lab model · AUC', 'cross-validated'),
      ('0.816', 'Basic model · AUC', 'validation on newer data'),
      ('0.884', 'Lab model · AUC', 'validation on newer data'),
    ],
    'results_text': [],
    'limits': [
      'The models were trained on the US NHANES population.',
      'There is no external validation yet.',
      'ShifAI is an awareness tool, not a diagnostic device.',
      'The experimental skin-photo model is not integrated into the application.',
    ],
    'media': [
      ('screens', 'ShifAI — Home, Trends and Eat and move (sample data)', '1500 / 986', 'wide'),
      ('risk', 'ShifAI — Home in Arabic, right to left', '585 / 1188', 'phone'),
      ('lab', 'ShifAI — HOMA-IR trends', '585 / 1188', 'phone'),
    ],
  },
  {
    'slug': 'summarizer', 'demo': 'A walk through the summarizer.', 'name': 'AI Document Summarizer',
    'domain': 'Natural language processing',
    'keys': ['Word2Vec', 'K-Means', 'NLTK', 'Flask'],
    'problem_line': 'Long documents take time to read, and their key points are hard to find.',
    'lede': 'A document summarisation application that extracts the most representative sentences from PDF, DOCX and TXT files.',
    'facts': [('Context', 'Internship at Tig’R, Meknès'), ('When', 'Jul 1 – Aug 8, 2026')],
    'repo': GH + 'aya119119/ai-document-summarizer',
    'problem': 'Long documents take time to read, and finding their key points is manual work, especially when they arrive in different formats.',
    'why': 'A faithful summary helps decide what needs reading in full. Because an extractive summary only uses sentences from the document itself, it cannot introduce statements the source never made.',
    'built_intro': 'A Flask web application with:',
    'built': [
      ('Upload', 'Document upload for PDF, DOCX and TXT files.'),
      ('Summarise', 'Extractive summarisation with summary statistics and the compression ratio.'),
      ('Account', 'Login, history and settings.'),
      ('Interface', 'A responsive HTML, CSS and JavaScript frontend.'),
    ],
    'approach': [
      'PDF, DOCX and TXT files are read with PyMuPDF and python-docx, then preprocessed, split into sentences and stemmed with NLTK’s Porter stemmer. Word2Vec embeddings are trained on the document itself with Gensim.',
      'Sentences, represented with those embeddings, are clustered with scikit-learn K-Means, and the most representative sentences form the extractive summary.',
    ],
    'pipeline': [
      ('Read', ['PyMuPDF', 'python-docx']),
      ('Prepare', ['Preprocessing', 'Sentence tokenisation', 'Porter stemming']),
      ('Embed', ['Document-specific Word2Vec']),
      ('Cluster', ['Scikit-learn K-Means']),
      ('Summarise', ['Representative sentences', 'Extractive summary']),
    ],
    'stack': [
      ('Backend', ['Flask', 'PyMuPDF', 'python-docx']),
      ('NLP', ['NLTK', 'Porter Stemmer', 'Gensim Word2Vec', 'Scikit-learn K-Means', 'NumPy']),
      ('Frontend', ['HTML', 'CSS', 'JavaScript', 'Tailwind CSS']),
      ('Testing', ['pytest']),
    ],
    'contribution': 'Engineered the summarisation pipeline: extractive summarisation with Word2Vec and K-Means, served by a Flask backend with a client frontend. Built during an AI development internship at Tig’R, Meknès (Jul 1 – Aug 8, 2026).',
    'decisions': [
      ('Extractive, not generative.', 'The summary is made of sentences selected from the document, chosen as representatives of K-Means sentence clusters.'),
      ('Embeddings per document.', 'Word2Vec embeddings are built for the specific document rather than taken from a general-purpose model.'),
      ('One pipeline for three formats.', 'PyMuPDF and python-docx bring PDF, DOCX and TXT into the same preprocessing path.'),
    ],
    'metrics': [('26', 'Test functions', 'across six modules, documented in the README')],
    'metrics_label': 'Testing',
    'results_text': ['No benchmark of summary quality is reported.'],
    'limits': [
      'The free-text instruction box is not yet connected: the summary is purely extractive.',
      'Word2Vec trained on a single short document gives weaker word vectors than a model trained on a large corpus.',
      'A next step could add an abstractive LLM layer while keeping extraction to limit factual errors.',
    ],
    'media': [
      ('app', 'AI Document Summarizer — home screen', '1825 / 863', 'wide'),
      ('stats', 'AI Document Summarizer — summary cards and compression ratio', '1827 / 857', ''),
    ],
  },
]

ARROW = '<span class="cs-flow-arrow" aria-hidden="true"></span>'
N = len(projects)


def slot(attrs, tag, label, file, ratio):
    return (f'<figure class="cs-media{attrs[0]}" {attrs[1]} data-alt="{label}" style="--ratio: {ratio}">\n'
            f'          <div class="cs-placeholder" role="img" aria-label="{tag}: {label}">\n'
            f'            <span class="cs-placeholder-tag">{tag}</span>\n'
            f'            <span class="cs-placeholder-name">{label}</span>\n'
            f'            <span class="cs-placeholder-file">{file}</span>\n'
            f'            <span class="cs-placeholder-ratio">{ratio.replace(" ", "")}</span>\n'
            f'          </div>\n'
            f'        </figure>')


def media(p, key, label, ratio, kind):
    """An image slot: site/site.js shows images/projects/<slug>-<key>.jpg as soon as that file exists."""
    src = f'images/projects/{p["slug"]}-{key}.jpg'
    extra = ' cs-media--' + kind if kind else ''
    return slot((extra, f'data-image-slot="projects/{p["slug"]}/{key}" data-src="{src}"'), 'Image placeholder', label, src, ratio)


def demo(p):
    """Demo video slots: site/site.js plays videos/<slug>-<key>.mp4 once that file
    exists. Most projects have one video (key "demo"); demo_parts lists several,
    shown one after another with a small label."""
    parts = p.get('demo_parts')
    if not parts:
        src = f'videos/{p["slug"]}-demo.mp4'
        label = f'{p["name"]} — demo video'
        return slot((' cs-media--wide', f'data-video="{src}"'), 'Video placeholder', label, src, p.get('demo_ratio', '16 / 9'))
    out = []
    for key, part in parts:
        src = f'videos/{p["slug"]}-{key}.mp4'
        label = f'{p["name"]} — demo video, {part.lower()}'
        out.append(f'<p class="cs-part">{part}</p>\n          '
                   + slot((' cs-media--wide', f'data-video="{src}"'), 'Video placeholder', label, src, p.get('demo_ratio', '16 / 9')))
    return '\n          '.join(out)


TAGLINES = {
    'mosquitovision': 'Identifying mosquitoes from photographs, and mapping where to look.',
    'moodscope': 'Sorting a listener’s liked songs into four moods.',
    'pinkops': 'Finding suspicious Wi-Fi access points — and where they are.',
    'picturealive': 'Photos turned into spoken explanations.',
    'nood': 'Coaching feedback on presentation videos.',
    'shifai': 'Insulin-resistance and prediabetes awareness, in three languages.',
    'summarizer': 'Extractive summaries of PDF, DOCX and TXT files.',
}


def year_of(p):
    """The year, only when the project's own facts state it."""
    for f in p['facts']:
        m = re.search(r'(20\d\d)', f[1])
        if f[0] == 'When' and m:
            return m.group(1)
    return ''


def chapter(p, key, title, body):
    return (f'        <section class="cs-chapter" id="{p["slug"]}-{key}" aria-labelledby="{p["slug"]}-{key}-title">\n'
            f'          <h3 id="{p["slug"]}-{key}-title">{title}</h3>\n'
            f'{body}\n'
            f'        </section>')


def paras(items, indent='          '):
    return '\n'.join(f'{indent}<p>{t}</p>' for t in items)


def case(i, p):
    """A case study in the shape of an editorial project page: a sticky
    chapter index on the left, one calm reading column on the right."""
    s = p['slug']
    prev_p = projects[i - 1] if i > 0 else None
    next_p = projects[i + 1] if i < N - 1 else None
    year = year_of(p)
    hero = [m for m in p['media'] if m[3] == 'wide']
    rest = [m for m in p['media'] if m[3] != 'wide']

    chapters = []  # (key, title, body)

    # Overview: the facts and the main screenshot.
    facts = ''.join(f'<div><dt>{f[0]}</dt><dd>{"<span class=\"cs-award-dot\" aria-hidden=\"true\"></span>" if len(f) > 2 else ""}{f[1]}</dd></div>' for f in p['facts'])
    body = f'          <p class="cs-lede">{p["lede"]}</p>'
    if facts:
        body += f'\n          <dl class="cs-facts">{facts}</dl>'
    chapters.append(('overview', 'Overview', body))

    chapters.append(('problem', 'The problem', f'          <p>{p["problem"]}</p>\n          <p class="cs-quiet"><b>Why it matters.</b> {p["why"]}</p>'))

    items = '\n'.join(f'            <li><b>{a}</b> {b}</li>' for a, b in p['built'])
    body = f'          <p>{p["built_intro"]}</p>\n          <ul class="cs-list">\n{items}\n          </ul>'
    if rest:
        kinds = ' cs-gallery--phones' if all(m[3] == 'phone' for m in rest) else ''
        figs = '\n          '.join(media(p, *m) for m in rest)
        body += f'\n          <div class="cs-gallery{kinds}">\n          {figs}\n          </div>'
    chapters.append(('built', p.get('built_title', 'What I built'), body))

    if p.get('demo'):
        chapters.append(('demo', 'Demo', f'          <p class="cs-quiet">{p["demo"]}</p>\n          ' + demo(p)))

    stages = '\n'.join(
        f'            <li><span class="cs-step">{k + 1:02d}</span><span class="cs-step-name">{name}</span><span class="cs-step-items">{" · ".join(its)}</span></li>'
        for k, (name, its) in enumerate(p['pipeline']))
    body = paras(p['approach']) + f'\n          <ol class="cs-pipeline" aria-label="{p["name"]} pipeline">\n{stages}\n          </ol>'
    if p.get('weights'):
        body += '\n          <p class="cs-quiet">Overall score: ' + ', '.join(f'{k} {v}%' for k, v in p['weights']) + '.</p>'
    if p.get('provenance'):
        rows = '\n'.join(f'              <tr><th scope="row">{a}</th><td>{b}</td><td>{c}</td></tr>' for a, b, c in p['provenance'])
        body += (f'\n          <table class="cs-provenance">\n            <thead><tr><th scope="col">Source</th><th scope="col">Type</th><th scope="col">What it provides</th></tr></thead>\n'
                 f'            <tbody>\n{rows}\n            </tbody>\n          </table>')
    chapters.append(('how', 'How it works', body))

    if p['decisions']:
        ds = '\n'.join(f'            <li><b>{a}</b> {b}</li>' for a, b in p['decisions'])
        chapters.append(('decisions', 'Decisions', f'          <ol class="cs-list cs-list--numbered">\n{ds}\n          </ol>'))
    else:
        chapters.append(('decisions', 'Decisions', f'          <p>{todo("the key engineering decisions and why you made them")}</p>'))

    body = ''
    if p['metrics']:
        ms = ''.join(f'<div class="cs-metric"><b>{v}</b><span>{k}</span><small>{c}</small></div>' for v, k, c in p['metrics'])
        body += f'          <div class="cs-metrics" aria-label="{p.get("metrics_label", "Measured results")}">{ms}</div>\n'
    body += paras(p['results_text']) if p['results_text'] else ('' if p['metrics'] else f'          <p>{todo("results or evaluation")}</p>')
    chapters.append(('results', 'Results', body.rstrip('\n')))

    body = f'          <p>{p["contribution"]}</p>' if p['contribution'] else ''
    if p.get('team'):
        body += ('\n' if body else '') + f'          <p class="cs-quiet">A collaborative project by a team of {len(p["team"])}: {", ".join(p["team"])}.</p>'
    chapters.append(('contribution', p.get('contribution_title') or ('My contribution' if p['contribution'] else 'Team'), body))

    if p['limits']:
        ls = '\n'.join(f'            <li>{t}</li>' for t in p['limits'])
        chapters.append(('limits', 'Limitations', f'          <ul class="cs-list">\n{ls}\n          </ul>'))
    else:
        chapters.append(('limits', 'Limitations', f'          <p>{todo("known limitations and what you would improve")}</p>'))

    stack = '\n'.join(f'            <div><dt>{g}</dt><dd>{" · ".join(ts)}</dd></div>' for g, ts in p['stack'])
    body = f'          <dl class="cs-stack">\n{stack}\n          </dl>'
    if p['repo']:
        short = p['repo'].replace(GH, 'github.com/')
        body += f'\n          <a class="cs-code-link" href="{p["repo"]}" target="_blank" rel="noopener"><span class="icon" data-icon="github" aria-hidden="true"></span>{short} <span aria-hidden="true">↗</span></a>'
    else:
        body += f'\n          <p class="cs-quiet">No public repository.</p>'
    chapters.append(('stack', 'Stack &amp; code', body))

    # Leave out chapters that only hold a "[To add …]" placeholder for now.
    def has_content(body):
        text = re.sub(r'<span class="placeholder">.*?</span>', '', body)
        text = re.sub(r'<[^>]+>', '', text)
        return bool(text.strip())
    chapters = [c for c in chapters if has_content(c[2])]
    toc = '\n'.join(f'            <li><a href="#{s}-{k}">{t}</a></li>' for k, t, _ in chapters)
    tags = [d.strip() for d in p['domain'].split('·')]
    pills = ''.join(f'<span class="cs-pill{" cs-pill--on" if j == 0 else ""}">{t}</span>' for j, t in enumerate(tags))
    sub = f' <span class="cs-sub">{p["subtitle"]}</span>' if p.get('subtitle') else ''
    shot = ''.join('\n        ' + media(p, *m) for m in hero)

    def pager(q, rel, label):
        if not q:
            return '<a class="cs-pager-link cs-pager-link--' + rel + '" href="#projects"><span class="cs-pager-dir">' + label + '</span><span class="cs-pager-name">All projects</span></a>'
        return (f'<a class="cs-pager-link cs-pager-link--{rel}" href="#projects/{q["slug"]}" rel="{rel}">'
                f'<span class="cs-pager-dir">{label}</span><span class="cs-pager-name">{q["name"]}</span></a>')

    year_html = f'<span class="cs-year">· {year}</span>' if year else ''
    return f"""    <section class="section wrap case-study" id="project-{s}" data-room-label="{p["name"]}" data-room-parent="projects" aria-labelledby="project-{s}-title">
      <div class="cs-layout">
        <nav class="cs-toc" aria-label="{p["name"]} chapters">
          <a class="cs-toc-back" href="#projects"><span aria-hidden="true">↩</span> Index</a>
          <ol>
{toc}
          </ol>
        </nav>
        <article class="cs-read">
          <header class="cs-head" id="{s}-top">
            <h2 id="project-{s}-title">{p["name"]} {year_html}</h2>
            <p class="cs-tagline">{TAGLINES.get(s, "")}{sub}</p>
            <p class="cs-pills">{pills}</p>
          </header>{shot}
{chr(10).join(chapter(p, k, t, b) for k, t, b in chapters)}
          <nav class="cs-pager" aria-label="More projects">
            {pager(prev_p, "prev", "← Previous")}
            {pager(next_p, "next", "Next →")}
          </nav>
        </article>
      </div>
      <a class="cs-top" href="#{s}-top"><span aria-hidden="true">↑</span> Back to top</a>
    </section>"""


def index():
    """Projects, all at once: one row per project. Hovering (or focusing) a row
    opens its one-line summary; the row itself opens the case study. No arrows,
    nothing to step through."""
    rows = []
    for i, p in enumerate(projects):
        year = year_of(p)
        tag = p['domain'].split('·')[0].strip()
        award = f'<span class="lab-award">{p["award"]}</span>' if p.get('award') and not p.get('award_neutral') else ''
        rows.append(f"""          <li class="lab-row" data-slug="{p["slug"]}">
            <a class="lab-link" href="#projects/{p["slug"]}" data-project="{p["slug"]}" aria-labelledby="lab-{p["slug"]}">
              <span class="lab-num">{i + 1:02d}</span>
              <span class="lab-main">
                <h3 class="lab-name" id="lab-{p["slug"]}">{p["name"]}</h3>
                <span class="lab-more"><span class="lab-line">{TAGLINES.get(p["slug"], "")}</span>{award}</span>
              </span>
              <span class="lab-tag">{tag}</span>
              <span class="lab-year">{year or ''}</span>
              <span class="lab-go" aria-hidden="true">→</span>
            </a>
          </li>""")
    return (f"""      <div class="lab" data-lab>
        <ol class="lab-rows">
{chr(10).join(rows)}
        </ol>
      </div>""")


def replace_region(text, name, content):
    pattern = re.compile(rf'(<!-- {name}:START -->)(.*?)(\n[ \t]*<!-- {name}:END -->)', re.S)
    if not pattern.search(text):
        sys.exit(f'Marker {name} not found in index.html')
    return pattern.sub(lambda m: m.group(1) + '\n' + content + m.group(3), text)


if __name__ == '__main__':
    html = INDEX.read_text(encoding='utf-8')
    html = replace_region(html, 'PROJECT INDEX', index())
    html = replace_region(html, 'CASE STUDIES', '\n\n'.join(case(i, p) for i, p in enumerate(projects)))
    INDEX.write_text(html, encoding='utf-8', newline='\n')
    print(f'Wrote {N} case studies and the project index to {INDEX.name}')

    # media.json lists the image/video slots whose files exist, so the page
    # shows them (site/site.js) without requesting files that aren't there.
    import json
    wanted = sorted(set(re.findall(r'data-(?:src|video|resume|avatar)="([^"]+)"', html)))
    present = [f for f in wanted if (ROOT / f).is_file()]
    (ROOT / 'media.json').write_text(json.dumps(present, indent=1) + '\n', encoding='utf-8', newline='\n')
    print(f'{len(present)} of {len(wanted)} media files present (media.json)')
