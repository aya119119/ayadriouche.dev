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
    'facts': [],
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
    'contribution': todo('your role on MosquitoVision AI and what you personally built'),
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
      'Segmentation agreement with SAM 2 masks is not the same as accuracy against ground truth.',
      'No expert has verified the outputs yet.',
      'The platform does not diagnose diseases or predict outbreaks.',
    ],
    'media': [
      ('globe', 'MosquitoVision — 3D globe screenshot', '16 / 9', 'wide'),
      ('map', 'MosquitoVision — environmental exploration map', '4 / 3', ''),
      ('pipeline', 'MosquitoVision — analysis pipeline', '4 / 3', ''),
    ],
  },
  {
    'slug': 'moodscope', 'name': 'MoodScope',
    'domain': 'Machine learning research · Music',
    'keys': ['NumPy', 'Custom K-Means', 'Custom MLP', 'Streamlit'],
    'problem_line': 'Music libraries are organised by artist and genre, but people often choose by mood.',
    'lede': 'A music intelligence research system that sorts a listener’s liked songs into four moods, combining unsupervised clustering with a supervised neural network, both written from scratch in NumPy.',
    'facts': [],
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
    'contribution': todo('your role on MoodScope and what you personally built'),
    'decisions': [
      ('Write the models from scratch.', 'K-Means and the MLP are implemented in NumPy; scikit-learn is used only for PCA and feature scaling.'),
      ('Compare two kinds of learning.', 'Unsupervised clustering and a supervised classifier work on the same songs and the same four moods.'),
      ('Measure the clusters.', 'Cluster quality is assessed with two internal metrics, Silhouette Score and the Davies-Bouldin index.'),
    ],
    'metrics': [],
    'results_text': ['Clusters are evaluated with Silhouette Score and the Davies-Bouldin index, and the results are explained in the app’s research-paper section. ' + todo('the measured scores, if you want to publish them')],
    'limits': [
      'The mood vectors include synthetic augmentation, so results should be read as describing those constructed features.',
      'Spotify access is limited to manually whitelisted accounts while the app is in Spotify’s Development Mode.',
    ],
    'media': [
      ('pca', 'MoodScope — PCA visualization', '16 / 9', 'wide'),
      ('clusters', 'MoodScope — mood clustering', '4 / 3', ''),
      ('paper', 'MoodScope — research-paper section', '4 / 3', ''),
    ],
  },
  {
    'slug': 'pinkops', 'name': 'PINKOPS',
    'subtitle': 'Wireless Security Detection System',
    'domain': 'Cybersecurity · Wireless networks',
    'keys': ['Airodump-ng', 'Trilateration', 'Folium'],
    'problem_line': 'Rogue Wi-Fi access points are hard to spot, and harder to locate.',
    'lede': 'A collaborative cybersecurity project that identifies suspicious wireless access points and visualises where potential threats are located.',
    'facts': [('Context', 'UEMF'), ('When', 'Nov 2025'), ('Team', 'Five members')],
    'repo': '',
    'problem': 'A rogue access point can imitate a legitimate network or sit quietly next to one. From a list of network names, it is hard to tell which transmitters are suspicious, and harder still to know where they are.',
    'why': 'Devices on campus and public networks often connect automatically, so a malicious access point can intercept traffic from many users. Locating it physically is part of removing it.',
    'built_intro': 'A wireless-security monitoring project built around:',
    'built': [
      ('Capture', '802.11 wireless monitoring with Airodump-ng on Kali Linux.'),
      ('Detect', 'Identification of suspicious access points.'),
      ('Locate', 'A trilateration algorithm to estimate where a transmitter is.'),
      ('Visualise', 'Potential threats shown on an interactive Folium map.'),
    ],
    'approach': [
      'Airodump-ng on Kali Linux captures 802.11 wireless traffic. Suspicious access points are identified, a trilateration algorithm estimates where a transmitter is, and potential threats are drawn on an interactive Folium map. The analysis is written in Python, with SciPy.',
    ],
    'pipeline': [
      ('Capture', ['Airodump-ng', 'Kali Linux']),
      ('Detect', ['Suspicious access points']),
      ('Locate', ['Trilateration algorithm']),
      ('Visualise', ['Folium map']),
    ],
    'stack': [
      ('Environment', ['Kali Linux', 'Airodump-ng']),
      ('Analysis', ['Python', 'SciPy', 'Trilateration']),
      ('Visualisation', ['Folium']),
    ],
    'team': ['Zahira Boulanouar', 'Salma El Messoussi', 'Aicha Zouine', 'Rabab Agoujim', 'Aya Driouche'],
    'contribution': todo('your part of the PINKOPS work'),
    'decisions': [],
    'metrics': [],
    'results_text': [],
    'limits': [],
    'media': [
      ('interface', 'PINKOPS — project interface', '16 / 9', 'wide'),
      ('map', 'PINKOPS — threat map (Folium)', '4 / 3', ''),
      ('capture', 'PINKOPS — Airodump-ng capture session', '4 / 3', ''),
    ],
  },
  {
    'slug': 'brainconnect', 'name': 'BrainConnect',
    'subtitle': 'AI Multi-Agent Medical Consensus System',
    'domain': 'Healthcare · Multimodal AI',
    'keys': ['Vision-language models', 'FastAPI', 'React'],
    'problem_line': 'Clinical information locked in PDF documents has to be found and re-typed by hand.',
    'lede': 'A medical document analysis system that reads PDF documents and extracts structured clinical information with vision-language models, returned as JSON.',
    'award': '3rd place · AMD Developer Hackathon Act II',
    'facts': [('Context', 'AMD Developer Hackathon Act II'), ('When', 'July 2026'), ('Outcome', '3rd place', True)],
    'repo': GH + 'Poppenspel-Advies/brainconnect-ai-multiagent-medical-consensus-system',
    'problem': 'Clinical information often arrives as PDF documents. Their content is readable by people but not structured, so getting it into a form that can be searched, compared or passed on is manual work.',
    'why': 'Structured clinical data can be reviewed and reused; information locked inside documents has to be found and re-typed by hand, which is slow and easy to get wrong.',
    'built_intro': 'A web application with:',
    'built': [
      ('Upload', 'A React and Vite interface for submitting PDF documents.'),
      ('Process', 'A FastAPI backend that processes the PDFs with PyMuPDF.'),
      ('Extract', 'Vision-language models, integrated through Fireworks AI, that extract structured clinical information.'),
      ('Return', 'The extracted information as JSON responses.'),
    ],
    'approach': [
      'A React and Vite interface sends PDF documents to a FastAPI backend. PyMuPDF processes each document, vision-language models accessed through Fireworks AI extract the structured clinical information, and the result comes back as JSON.',
    ],
    'pipeline': [
      ('Input', ['PDF document', 'React · Vite']),
      ('API', ['FastAPI']),
      ('Process', ['PyMuPDF']),
      ('Extract', ['Vision-language models', 'Fireworks AI']),
      ('Output', ['Structured JSON']),
    ],
    'stack': [
      ('Frontend', ['React', 'Vite']),
      ('Backend', ['FastAPI', 'PyMuPDF']),
      ('Models', ['Vision-language models via Fireworks AI']),
    ],
    'contribution': todo('your role in the BrainConnect team and what you personally built'),
    'decisions': [
      ('Structured output.', 'Results come back as JSON rather than free text, so the extracted information can be used by other software.'),
      ('Vision-language models.', 'Extraction uses vision-language models, integrated through Fireworks AI, alongside PyMuPDF’s PDF processing.'),
    ],
    'metrics': [],
    'results_text': ['3rd place at the AMD Developer Hackathon Act II, July 2026.'],
    'limits': [],
    'media': [
      ('analysis', 'BrainConnect — medical document analysis', '16 / 9', 'wide'),
      ('json', 'BrainConnect — structured JSON output', '4 / 3', ''),
      ('team', 'BrainConnect — team at the AMD Developer Hackathon', '4 / 3', ''),
    ],
  },
  {
    'slug': 'nood', 'name': 'NOOD',
    'subtitle': 'AI Presentation Coach',
    'domain': 'Multimodal AI · Speech and vision',
    'keys': ['MediaPipe', 'Whisper', 'wav2vec2', 'LLM tone analysis'],
    'problem_line': 'Practising a presentation alone gives no feedback at all.',
    'lede': 'A multimodal AI system that analyses a presentation video for body language, speech delivery and tone–content alignment, then returns a score, a grade and coaching feedback.',
    'award': 'STARTECH Incubator · 3rd edition',
    'award_neutral': True,
    'facts': [('Role', 'AI &amp; ML Lead / Co-founder'), ('Context', 'STARTECH Incubator · 3rd edition'), ('When', '2026')],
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
    'contribution': '<strong>AI &amp; ML Lead / Co-founder.</strong> Co-engineered NOOD. The work included adapting acoustic voice models for Moroccan Darija and pitching to investors at MRTB. ' + todo('the parts of the system you led'),
    'decisions': [
      ('Three separate dimensions.', 'Body language, speech delivery and tone–content alignment are scored separately before being combined.'),
      ('Explicit weighting.', 'The overall score weights speech at 40%, body language at 30% and tone–content fit at 30%.'),
      ('Machine-readable results.', 'Every analysis produces a JSON report alongside the score, grade and coaching feedback.'),
    ],
    'metrics': [],
    'results_text': ['Each analysis returns a JSON report with an overall score, a grade and coaching feedback, shown on an interactive video timeline.', 'Developed within the STARTECH Incubator (3rd edition) and pitched to investors at MRTB.'],
    'limits': [],
    'media': [
      ('dashboard', 'NOOD — presentation analysis dashboard', '16 / 9', 'wide'),
      ('report', 'NOOD — coaching report', '4 / 3', ''),
      ('pitch', 'NOOD — pitch at MRTB', '4 / 3', ''),
    ],
  },
  {
    'slug': 'shifai', 'name': 'ShifAI',
    'domain': 'Mobile health · Machine learning',
    'keys': ['Flutter', 'Logistic regression', 'Neural network', 'Supabase'],
    'problem_line': 'Insulin resistance and prediabetes develop quietly, and lab values mean little without explanation.',
    'lede': 'A multilingual health-awareness app focused on insulin-resistance and prediabetes risk indicators, available in English, French and Arabic.',
    'facts': [],
    'repo': GH + 'Rabaaab/ShifAI-',
    'problem': 'Insulin resistance and prediabetes usually develop without obvious symptoms. Lab values that could point to them, such as fasting glucose and insulin, mean little without an explanation.',
    'why': 'Prediabetes can progress to type 2 diabetes. Understanding risk indicators early, in your own language and with food guidance that fits local habits, is the first step towards changing them.',
    'built_intro': 'A Flutter app that brings together:',
    'built': [
      ('Risk estimation', 'Logistic regression and a small neural network, trained in Python, as a basic model and a lab model.'),
      ('HOMA-IR', 'Calculation of the HOMA-IR insulin-resistance index.'),
      ('Lab reports', 'Text recognition on lab reports with Google ML Kit.'),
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
      ('Data &amp; accounts', ['Supabase', 'SQLite / local storage']),
    ],
    'contribution': todo('your role on ShifAI and what you personally built'),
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
      ('screens', 'ShifAI — app screens in English, French and Arabic', '16 / 9', 'wide'),
      ('risk', 'ShifAI — risk result and HOMA-IR screen', '9 / 16', 'phone'),
      ('lab', 'ShifAI — lab-report recognition screen', '9 / 16', 'phone'),
    ],
  },
  {
    'slug': 'summarizer', 'name': 'AI Document Summarizer',
    'domain': 'Natural language processing',
    'keys': ['Word2Vec', 'K-Means', 'NLTK', 'Flask'],
    'problem_line': 'Long documents take time to read, and their key points are hard to find.',
    'lede': 'A document summarisation application that extracts the most representative sentences from PDF, DOCX and TXT files.',
    'facts': [('When', 'Summer 2026')],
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
      ('Frontend', ['HTML', 'CSS', 'JavaScript']),
    ],
    'contribution': 'Engineered the summarisation pipeline: extractive summarisation with Word2Vec and K-Means, served by a Flask backend with a client frontend. Built during a summer internship at Tig’R, Meknes (Jul — Aug 2026).',
    'decisions': [
      ('Extractive, not generative.', 'The summary is made of sentences selected from the document, chosen as representatives of K-Means sentence clusters.'),
      ('Embeddings per document.', 'Word2Vec embeddings are built for the specific document rather than taken from a general-purpose model.'),
      ('One pipeline for three formats.', 'PyMuPDF and python-docx bring PDF, DOCX and TXT into the same preprocessing path.'),
    ],
    'metrics': [('26', 'Test functions', 'across six modules, documented in the README')],
    'metrics_label': 'Testing',
    'results_text': ['No benchmark of summary quality is reported.'],
    'limits': [],
    'media': [
      ('app', 'AI Document Summarizer — application screenshot', '16 / 9', 'wide'),
      ('stats', 'AI Document Summarizer — summary statistics and compression ratio', '4 / 3', ''),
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
    """A demo-video slot: site/site.js shows videos/<slug>-demo.mp4 as soon as that file exists."""
    src = f'videos/{p["slug"]}-demo.mp4'
    fig = slot((' cs-media--video', f'data-video="{src}"'), 'Demo · screen recording', f'{p["name"]} — demo video, coming soon', src, '16 / 9')
    return f'      <div class="cs-demo reveal" id="demo-{p["slug"]}">\n        {fig}\n      </div>'


def block(label, body, extra='', kicker=''):
    k = f'<span class="cs-kicker">{kicker}</span>' if kicker else ''
    return (f'      <div class="cs-block{extra} reveal">\n'
            f'        <h3 class="cs-label">{k}{label}</h3>\n'
            f'        <div class="cs-body">\n{body}\n        </div>\n'
            f'      </div>')


def paras(items):
    return '\n'.join(f'          <p>{t}</p>' for t in items)


def deep(label, body):
    """One expandable chapter of the technical deep-dive."""
    return (f'        <details class="cs-deep-item">\n'
            f'          <summary><span>{label}</span><span class="cs-deep-icon" aria-hidden="true"></span></summary>\n'
            f'          <div class="cs-deep-body">\n{body}\n          </div>\n'
            f'        </details>')


def case(i, p):
    num = f'{i + 1:02d}'
    prev_p = projects[i - 1] if i > 0 else None
    next_p = projects[i + 1] if i < N - 1 else None
    title = p['name']
    out = []
    out.append(f'    <section class="section wrap case-study" id="project-{p["slug"]}" data-room-label="{title}" data-room-parent="projects" data-world="{p["slug"]}" aria-labelledby="project-{p["slug"]}-title">')

    # ── Introduction ──
    facts = ''.join(
        f'<div class="cs-fact"><dt>{f[0]}</dt><dd>{"<span class=\"cs-award-dot\" aria-hidden=\"true\"></span>" if len(f) > 2 else ""}{f[1]}</dd></div>'
        for f in p['facts'])
    repo = (f'<a class="cs-repo" href="{p["repo"]}" target="_blank" rel="noopener">GitHub <span aria-hidden="true">↗</span></a>'
            if p['repo'] else '')
    sub = f'<p class="cs-subtitle">{p["subtitle"]}</p>' if p.get('subtitle') else ''
    out.append(f"""      <header class="cs-header">
        <div class="cs-header-meta">
          <a class="cs-back" href="#projects"><span aria-hidden="true">←</span> All projects</a>
          <span class="cs-index"><b>{num}</b>/{N:02d}</span>
        </div>
        <div class="cs-title">
          <p class="cs-domain">{p["domain"]}</p>
          <h2 id="project-{p["slug"]}-title">{title}</h2>
          {sub}
          <p class="cs-lede">{p["lede"]}</p>
          <div class="cs-header-foot">
            {"<dl class=\"cs-facts\">" + facts + "</dl>" if facts else ""}
            {repo}
          </div>
        </div>
      </header>""")

    # ── The demo first (a screen recording, once provided), numbers beneath ──
    out.append(demo(p))
    if p['metrics']:
        ms = ''.join(f'<div class="cs-metric"><b>{v}</b><span class="cs-metric-name">{k}</span><span class="cs-metric-context">{c}</span></div>' for v, k, c in p['metrics'])
        out.append(f'      <div class="cs-metrics cs-metrics--band reveal" aria-label="{p.get("metrics_label", "Measured results")}">{ms}</div>')

    # ── The problem, in one statement ──
    out.append(block('The problem', f'          <p class="cs-statement">{p["problem"]}</p>', ' cs-block--statement', 'Why this exists'))

    # ── What I built: tiles ──
    tiles = '\n'.join(f'            <li><span class="cs-tile-n">{k + 1:02d}</span><span class="cs-feature-name">{a}</span><span class="cs-feature-text">{b}</span></li>' for k, (a, b) in enumerate(p['built']))
    out.append(block('What I built', f'          <p class="cs-intro">{p["built_intro"]}</p>\n          <ul class="cs-tiles">\n{tiles}\n          </ul>', ' cs-block--wide'))

    # ── Architecture ──
    stages = f'\n            {ARROW}\n'.join(
        f'            <li class="cs-flow-stage"><span class="cs-flow-step">{k + 1:02d}</span><span class="cs-flow-name">{name}</span>' + ''.join(f'<span class="cs-flow-item">{it}</span>' for it in its) + '</li>'
        for k, (name, its) in enumerate(p['pipeline']))
    arch = f'          <ol class="cs-flow" aria-label="{title} pipeline">\n{stages}\n          </ol>'
    if p.get('weights'):
        w = ''.join(f'<div class="cs-weight" style="--w: {v}"><span>{k}</span><b>{v}%</b></div>' for k, v in p['weights'])
        arch += f'\n          <p class="cs-sublabel">Overall score weighting</p>\n          <div class="cs-weights">{w}</div>'
    out.append(block('How it works', arch, ' cs-block--wide', 'Architecture &amp; pipeline'))

    # ── Real media: screenshot, demo, gallery ──
    hero = [m for m in p['media'] if m[3] == 'wide']
    rest = [m for m in p['media'] if m[3] != 'wide']
    figs = ''.join('\n        ' + media(p, *m) for m in hero)
    out.append(f'      <div class="cs-reel reveal">{figs}\n      </div>')
    if rest:
        figs = '\n        '.join(media(p, *m) for m in rest)
        kinds = ' cs-gallery--phones' if all(m[3] == 'phone' for m in rest) else ''
        out.append(f'      <div class="cs-gallery{kinds} reveal">\n        {figs}\n      </div>')

    # ── Results (metrics are in the world band above) ──
    body = paras(p['results_text']) if p['results_text'] else ('' if p['metrics'] else f'          <p>{todo("results or evaluation")}</p>')
    if body:
        out.append(block('Results &amp; evaluation', body))

    # ── My contribution ──
    body = f'          <p>{p["contribution"]}</p>'
    if p.get('team'):
        names = ''.join(f'<li>{t}</li>' for t in p['team'])
        body += f'\n          <p>A collaborative project by a team of {len(p["team"])}:</p>\n          <ul class="cs-team">{names}</ul>'
    out.append(block('My contribution', body))

    # ── Limitations ──
    if p['limits']:
        ls = '\n'.join(f'            <li>{t}</li>' for t in p['limits'])
        out.append(block('Limitations', f'          <ul class="cs-limits">\n{ls}\n          </ul>'))
    else:
        out.append(block('Limitations', f'          <p>{todo("known limitations and what you would improve")}</p>'))

    # ── Technical deep-dive (expandable) ──
    items = []
    items.append(deep('Why it matters', f'            <p>{p["why"]}</p>'))
    items.append(deep('Technical approach', '\n'.join(f'            <p>{x}</p>' for x in p['approach'])))
    if p['decisions']:
        ds = '\n'.join(f'              <li><b>{a}</b> {b}</li>' for a, b in p['decisions'])
        items.append(deep('Engineering decisions', f'            <ol class="cs-decisions">\n{ds}\n            </ol>'))
    else:
        items.append(deep('Engineering decisions', f'            <p>{todo("the key engineering decisions and why you made them")}</p>'))
    if p.get('provenance'):
        rows = '\n'.join(f'                <tr><th scope="row">{a}</th><td><span class="cs-prov cs-prov--{"synthetic" if "ynthetic" in b else "real"}">{b}</span></td><td>{c}</td></tr>' for a, b, c in p['provenance'])
        items.append(deep('Where the data comes from', f'            <table class="cs-provenance">\n              <thead><tr><th scope="col">Source</th><th scope="col">Type</th><th scope="col">What it provides</th></tr></thead>\n              <tbody>\n{rows}\n              </tbody>\n            </table>'))
    stack = '\n'.join(
        f'              <div><dt>{g}</dt><dd>' + ''.join(f'<span class="cs-chip">{t}</span>' for t in ts) + '</dd></div>'
        for g, ts in p['stack'])
    items.append(deep('Technology stack', f'            <dl class="cs-stack">\n{stack}\n            </dl>'))
    out.append('      <div class="cs-deep reveal">\n        <h3 class="cs-label"><span class="cs-kicker">For the curious</span>Technical deep-dive</h3>\n' + '\n'.join(items) + '\n      </div>')

    # ── Code ──
    if p['repo']:
        short = p['repo'].replace(GH, 'github.com/')
        code = f'          <a class="cs-code-link" href="{p["repo"]}" target="_blank" rel="noopener"><span class="icon" data-icon="github" aria-hidden="true"></span><span>{short}</span><span aria-hidden="true">↗</span></a>'
    else:
        code = f'          <p>No public repository. {todo("a repository link, if one becomes public")}</p>'
    out.append(block('Code', code))

    # ── Previous / next ──
    def pager(q, rel, label):
        if not q:
            return '<a class="cs-pager-link cs-pager-link--' + rel + '" href="#projects"><span class="cs-pager-dir">' + label + '</span><span class="cs-pager-name">All projects</span></a>'
        return (f'<a class="cs-pager-link cs-pager-link--{rel}" href="#projects/{q["slug"]}" rel="{rel}" data-project="{q["slug"]}">'
                f'<span class="cs-pager-dir">{label}</span><span class="cs-pager-name">{q["name"]}</span></a>')
    out.append(f"""      <nav class="cs-pager" aria-label="More projects">
        {pager(prev_p, "prev", "← Previous world")}
        <a class="cs-pager-all" href="#projects">Index</a>
        {pager(next_p, "next", "Next world →")}
      </nav>""")
    out.append('    </section>')
    return '\n'.join(out)


def index():
    rows = []
    for i, p in enumerate(projects):
        award = ''
        if p.get('award'):
            dot = '' if p.get('award_neutral') else '<span class="cs-award-dot" aria-hidden="true"></span>'
            award = f'<span class="pi-award">{dot}{p["award"]}</span>'
        sub = f' <span class="pi-sub">{p["subtitle"]}</span>' if p.get('subtitle') else ''
        keys = ''.join(f'<span class="pw-key">{k}</span>' for k in p['keys'])
        rows.append(f"""        <li class="pw reveal">
          <div class="pw-link">
            <a class="pw-art" href="#demo-{p["slug"]}" data-project="{p["slug"]}" aria-label="Watch the {p["name"]} demo">
              <span class="pw-num" aria-hidden="true">{i + 1:02d}</span>
              <span class="pw-demo"><span class="pw-play" aria-hidden="true"></span><span class="pw-demo-label">Watch the demo</span><small>Screen recording · coming soon</small></span>
            </a>
            <a class="pw-text" href="#projects/{p["slug"]}" data-project="{p["slug"]}">
              <span class="pi-domain">{p["domain"]}</span>
              <h3 class="pw-name">{p["name"]}{sub}</h3>
              <span class="pw-problem">{p["problem_line"]}</span>
              <span class="pw-keys">{keys}</span>
              <span class="pw-end">{award}<span class="pi-cta">Read the case study <span aria-hidden="true">→</span></span></span>
            </a>
          </div>
        </li>""")
    return ('      <ol class="project-worlds">\n' + '\n'.join(rows) + '\n      </ol>')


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
    wanted = sorted(set(re.findall(r'data-(?:src|video|resume)="([^"]+)"', html)))
    present = [f for f in wanted if (ROOT / f).is_file()]
    (ROOT / 'media.json').write_text(json.dumps(present, indent=1) + '\n', encoding='utf-8', newline='\n')
    print(f'{len(present)} of {len(wanted)} media files present (media.json)')
