// The archive in My Universe: the things that shaped Aya lately.
//
// Each shelf is drawn as its own kind of object (sleeves, spines, sheets…).
// To fill a shelf, replace the placeholders. `by` (author, host, creator) and
// `note` (a line about why it stayed with you) are optional.
// The Music shelf is filled automatically from music/tracks.js.

const todo = (what) => ({ title: `[To add: ${what}]`, by: '', note: '' });

export const shelves = [
  { id: 'music', name: 'Music', kind: 'sleeve', fromTracks: true },
  { id: 'books', name: 'Books', kind: 'spine', items: [todo('a book you read'), todo('a book you read'), todo('a book you read'), todo('a book you read')] },
  { id: 'podcasts', name: 'Podcasts', kind: 'wave', items: [todo('a podcast you listen to'), todo('a podcast you listen to'), todo('a podcast you listen to')] },
  { id: 'watching', name: 'Watching', kind: 'screen', items: [todo('a series, film or talk'), todo('a series, film or talk'), todo('a series, film or talk')] },
  {
    id: 'research',
    name: 'Research',
    kind: 'sheet',
    items: [
      { title: 'Privacy-Preserving Record Linkage', by: 'A direction I’m exploring', note: 'Finding records that describe the same person across separate databases, without exposing the identifying data itself.' },
      { title: 'Secure Federated Learning', by: 'A direction I’m exploring', note: 'Training one model on data that never leaves its owners, with protections so what is shared doesn’t reveal what is behind it.' },
      todo('a paper that changed how you think')
    ]
  },
  { id: 'ideas', name: 'Ideas', kind: 'note', items: [todo('an idea you keep coming back to'), todo('a question you want to answer'), todo('something you want to build')] }
];
