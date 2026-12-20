// The songs behind the little album disc in "My universe".
//
// To change or add a song from SoundCloud: add { soundcloud: '<song link>',
// title, artist, cover } (cover: "thumbnail_url" from
// https://soundcloud.com/oembed?format=json&url=<song link>).
//
// To change or add a song from Spotify:
//   1. In Spotify: Share → Copy Song Link, e.g.
//      https://open.spotify.com/track/3DzWFxyzsAVblVNndiU9CW?si=...
//      The id is the part after /track/ and before the "?".
//   2. Add an entry below with that id, the title and the artist.
//   3. For the cover, open https://open.spotify.com/oembed?url=<song link>
//      in a browser and copy "thumbnail_url".
//
// The first song is the one shown on the disc when the page loads.

export const tracks = [
  {
    id: '3DzWFxyzsAVblVNndiU9CW',
    title: 'i saw you',
    artist: 'Fred again..',
    cover: 'https://i.scdn.co/image/ab67616d00001e029574df129a4a2f4fa4990286'
  },
  {
    id: '2JBLYcfNM9XDWpXp4099l0',
    title: 'The Feeling',
    artist: 'White House',
    cover: 'https://i.scdn.co/image/ab67616d00001e02f861d767e86b676612b7292b'
  },
  {
    id: '7p6lz0cjRukXzHxOopaBZj',
    title: 'Victory Lap Five',
    artist: 'Fred again.., Skepta & more',
    cover: 'https://i.scdn.co/image/ab67616d00001e024018b70099d433d9c8aabb12'
  },
  {
    soundcloud: 'https://soundcloud.com/ros-beh/find-my-home-feat-lia-joham',
    title: 'Find My Home (feat. LIA JOHAM)',
    artist: 'Rosbeh',
    cover: 'https://i1.sndcdn.com/artworks-Xvi9fZAhWgti-0-t500x500.jpg'
  },
  {
    soundcloud: 'https://soundcloud.com/anemoiarecordings/don-toliver-x-sheloveztre-give-it-up',
    title: 'Give It Up (Remix)',
    artist: 'Don Toliver x SheLovezTre x theshadowgovernment',
    cover: 'https://i1.sndcdn.com/artworks-zftHk37MmLM7fN6K-sulBQA-t500x500.jpg'
  },
  {
    soundcloud: 'https://soundcloud.com/jbatteer/nothing-but-good-to-you-fred-again-roze-remix',
    title: 'Nothing But Good To You (Fred again.. Roze Remix)',
    artist: 'Batteer',
    cover: 'https://i1.sndcdn.com/artworks-mktkyQUH071fNS1c-U5SzQw-t500x500.jpg'
  },
  {
    soundcloud: 'https://soundcloud.com/user-515948780/fred-again-id-4-aruns-roof-london',
    title: 'ID 4 (Arun’s Roof, London)',
    artist: 'Fred again..',
    cover: 'https://i1.sndcdn.com/artworks-CpHZFF9vmGBpOTaV-bK25yg-t500x500.jpg'
  },
  {
    soundcloud: 'https://soundcloud.com/user-515948780/fred-again-cautious-tuesday-idea',
    title: 'Cautious (Tuesday Idea)',
    artist: 'Fred again..',
    cover: 'https://i1.sndcdn.com/artworks-CpHZFF9vmGBpOTaV-bK25yg-t500x500.jpg'
  },
  {
    soundcloud: 'https://soundcloud.com/eric-lau-910809774/fred-again-id-further-away',
    title: 'ID (Further Away)',
    artist: 'Fred again..',
    cover: ''
  },
  {
    soundcloud: 'https://soundcloud.com/nicolaj-petersen-482937680/yebba-my-mind-fred-again-edit',
    title: 'My Mind (Fred again.. edit)',
    artist: 'Yebba',
    cover: 'https://i1.sndcdn.com/artworks-MUzby6yOxDxj8Wnz-1CN74Q-t500x500.jpg'
  }
];
