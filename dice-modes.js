'use strict';
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.__RS_DICE = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
'use strict';
/**
 * Exposure Dice d20 mode catalogs — shared by API + client copy in app.js.
 * One die (1–20). User picks a mode, then rolls.
 */
var DICE_MODES = [
  {
    id: 'basic',
    label: 'Basic',
    labelEn: 'Basic',
    color: '#f5c518',
    tasks: [
      { n: 1, text: 'On all fours with a toothbrush in your ass. Say out loud “I am the dog of ruinexpose.com”.', proof: 'video', publish: 'twitter', say: 'I am the dog of ruinexpose.com' },
      { n: 2, text: 'Drink a glass of your own piss. Say “I like drinking my piss”.', proof: 'video', publish: 'upload', say: 'I like drinking my piss' },
      { n: 3, text: 'Lick your used socks for 40 seconds while saying “I am filthy”.', proof: 'video', publish: 'upload', say: 'I am filthy' },
      { n: 4, text: 'On your knees with your face on the floor and your ass up for 1 minute. Say “look at my ass”.', proof: 'video', publish: 'upload', say: 'look at my ass' },
      { n: 5, text: 'Write “ruinexpose dog” on your forehead and take a selfie.', proof: 'photo', publish: 'twitter', say: '' },
      { n: 6, text: 'Put your finger in your ass and then suck your finger. Say “I like my own ass”.', proof: 'video', publish: 'upload', say: 'I like my own ass' },
      { n: 7, text: 'On all fours licking the bathroom floor for 30 seconds. Say “I am a dog”.', proof: 'video', publish: 'upload', say: 'I am a dog' },
      { n: 8, text: 'Smell and lick your feet for 30 seconds. Say “I love my dirty feet”.', proof: 'video', publish: 'upload', say: 'I love my dirty feet' },
      { n: 9, text: 'Sitting with your legs wide open and your tongue out. Say “look at me”.', proof: 'photo', publish: 'twitter', say: 'look at me' },
      { n: 10, text: 'Sock on your head + on all fours. Say “I am a dog”.', proof: 'video', publish: 'upload', say: 'I am a dog' },
      { n: 11, text: 'Write “ruinexpose little slave” on your chest and take a photo.', proof: 'photo', publish: 'twitter', say: '' },
      { n: 12, text: 'On your knees smelling the toilet seat for 30 seconds. Say “I like smelling the bathroom”.', proof: 'video', publish: 'upload', say: 'I like smelling the bathroom' },
      { n: 13, text: 'On all fours with a household object in your ass. Say “I have something in my ass”.', proof: 'photo', publish: 'upload', say: 'I have something in my ass' },
      { n: 14, text: 'Very close selfie with your mouth open and your tongue out. Say “I am a slut”.', proof: 'photo', publish: 'upload', say: 'I am a slut' },
      { n: 15, text: 'Lick the kitchen floor for 20 seconds. Say “I am a dirty dog”.', proof: 'video', publish: 'upload', say: 'I am a dirty dog' },
      { n: 16, text: 'On your knees with your hands behind your back and your tongue out for 40 seconds.', proof: 'video', publish: 'upload', say: '' },
      { n: 17, text: 'Write “ruinexpose fag” on your body and take a photo.', proof: 'photo', publish: 'twitter', say: '' },
      { n: 18, text: 'On all fours moving like a dog for 45 seconds. Say “woof woof I am the dog of ruinexpose”.', proof: 'video', publish: 'upload', say: 'woof woof I am the dog of ruinexpose' },
      { n: 19, text: 'Smell and lick your shoes for 30 seconds. Say “I like my dirty shoes”.', proof: 'video', publish: 'upload', say: 'I like my dirty shoes' },
      { n: 20, text: 'On your knees with your face pressed to the floor. Say “I am a dog”. Post on Twitter mentioning ruinexpose.com', proof: 'photo', publish: 'twitter', say: 'I am a dog' }
    ]
  },
  {
    id: 'sissy',
    label: 'Sissy',
    labelEn: 'Sissy',
    color: '#e879f9',
    tasks: [
      { n: 1, text: 'Only heels + on all fours. Say “I am a ruinexpose sissy”.', proof: 'video', publish: 'twitter', say: 'I am a ruinexpose sissy' },
      { n: 2, text: 'Wig + makeup + kneeling. Say “I am a sissy slut”.', proof: 'photo', publish: 'upload', say: 'I am a sissy slut' },
      { n: 3, text: 'Panties + on all fours with ass up. Say “look at my sissy ass”.', proof: 'video', publish: 'upload', say: 'look at my sissy ass' },
      { n: 4, text: 'Full makeup + mirror selfie. Say “I am a sissy”.', proof: 'photo', publish: 'twitter', say: 'I am a sissy' },
      { n: 5, text: 'Stockings + on your knees. Say “I am a dirty sissy”.', proof: 'photo', publish: 'upload', say: 'I am a dirty sissy' },
      { n: 6, text: 'Wig + licking the toilet seat. Say “I like licking the bathroom”.', proof: 'video', publish: 'upload', say: 'I like licking the bathroom' },
      { n: 7, text: 'Makeup + write “sissy slut” on your body. Say “I am a ruinexpose sissy slut”.', proof: 'photo', publish: 'twitter', say: 'I am a ruinexpose sissy slut' },
      { n: 8, text: 'Heels + on your knees with your tongue out. Say “I am your sissy”.', proof: 'video', publish: 'upload', say: 'I am your sissy' },
      { n: 9, text: 'Panties + on all fours. Say “I have my ass up like a sissy”.', proof: 'photo', publish: 'upload', say: 'I have my ass up like a sissy' },
      { n: 10, text: 'Wig + makeup + selfie with your mouth open. Say “I am a slut”.', proof: 'photo', publish: 'twitter', say: 'I am a slut' },
      { n: 11, text: 'Short skirt + on all fours. Say “I am a sissy”.', proof: 'video', publish: 'upload', say: 'I am a sissy' },
      { n: 12, text: 'Makeup + lick the floor. Say “sissies lick the floor”.', proof: 'video', publish: 'upload', say: 'sissies lick the floor' },
      { n: 13, text: 'Heels + stockings + on your knees. Say “look at me”.', proof: 'photo', publish: 'upload', say: 'look at me' },
      { n: 14, text: 'Wig + on all fours with something in your ass. Say “I have something in my ass”.', proof: 'photo', publish: 'upload', say: 'I have something in my ass' },
      { n: 15, text: 'Makeup + full-body selfie. Say “I am a ruinexpose sissy”.', proof: 'photo', publish: 'twitter', say: 'I am a ruinexpose sissy' },
      { n: 16, text: 'Panties + on all fours. Say “I am a dirty sissy”.', proof: 'video', publish: 'upload', say: 'I am a dirty sissy' },
      { n: 17, text: 'Write “ruinexpose sissy” on your body and take a photo.', proof: 'photo', publish: 'twitter', say: '' },
      { n: 18, text: 'Women’s underwear + on your knees with your tongue out. Say “I am a sissy slut”.', proof: 'photo', publish: 'upload', say: 'I am a sissy slut' },
      { n: 19, text: 'Wig + makeup + licking socks. Say “I like socks”.', proof: 'video', publish: 'upload', say: 'I like socks' },
      { n: 20, text: 'Heels + on all fours moving. Say “I am the sissy of ruinexpose”.', proof: 'video', publish: 'twitter', say: 'I am the sissy of ruinexpose' }
    ]
  },
  {
    id: 'exposure',
    label: 'Exposure Addict',
    labelEn: 'Exposure Addict',
    color: '#fb7185',
    tasks: [
      { n: 1, text: 'Mirror selfie with your tongue out. Say “I am a ruinexpose slut”.', proof: 'photo', publish: 'twitter', say: 'I am a ruinexpose slut' },
      { n: 2, text: 'Full-body nude photo with your face visible. Say “look at all of me”.', proof: 'photo', publish: 'upload', say: 'look at all of me' },
      { n: 3, text: '20-second video walking naked around the house. Say “I am naked in my house”.', proof: 'video', publish: 'twitter', say: 'I am naked in my house' },
      { n: 4, text: 'Selfie near the window with your tongue out. Say “I want to be seen”.', proof: 'photo', publish: 'upload', say: 'I want to be seen' },
      { n: 5, text: 'Photo sitting with your legs wide open and your face visible. Say “look at me”.', proof: 'photo', publish: 'twitter', say: 'look at me' },
      { n: 6, text: '20-second video on all fours with your face visible. Say “I am a dog”.', proof: 'video', publish: 'upload', say: 'I am a dog' },
      { n: 7, text: 'Mirror selfie with your hands behind your back and your tongue out. Say “I am a slut”.', proof: 'photo', publish: 'upload', say: 'I am a slut' },
      { n: 8, text: 'Very close face photo with your mouth open. Say “look at my mouth”.', proof: 'photo', publish: 'twitter', say: 'look at my mouth' },
      { n: 9, text: '15-second video on your knees with your face visible. Say “I am on my knees”.', proof: 'video', publish: 'upload', say: 'I am on my knees' },
      { n: 10, text: 'Selfie with your shirt lifted and your face visible. Say “look at me”. Write ruinexpose.com.', proof: 'photo', publish: 'upload', say: 'look at me' },
      { n: 11, text: 'Side nude photo. Say “look at me from the side”.', proof: 'photo', publish: 'twitter', say: 'look at me from the side' },
      { n: 12, text: 'Video on all fours through the living room with your face visible. Say “I am the dog of ruinexpose”.', proof: 'video', publish: 'upload', say: 'I am the dog of ruinexpose' },
      { n: 13, text: 'Bathroom selfie with your ass toward the mirror. Say “look at my ass”.', proof: 'photo', publish: 'upload', say: 'look at my ass' },
      { n: 14, text: 'Full-body photo with your tongue out. Say “I am a slut”.', proof: 'photo', publish: 'twitter', say: 'I am a slut' },
      { n: 15, text: '15-second video on your knees smelling the floor. Say “I like smelling the floor”.', proof: 'video', publish: 'upload', say: 'I like smelling the floor' },
      { n: 16, text: 'Selfie with your mouth open very close to the camera. Say “look at me”.', proof: 'photo', publish: 'twitter', say: 'look at me' },
      { n: 17, text: 'Nude photo on your knees with your hands behind your back. Say “I am on my knees”.', proof: 'photo', publish: 'upload', say: 'I am on my knees' },
      { n: 18, text: 'Video walking toward the camera naked. Say “here I come”.', proof: 'video', publish: 'upload', say: 'here I come' },
      { n: 19, text: 'Mirror selfie with one hand on your ass. Say “look at my ass”.', proof: 'photo', publish: 'twitter', say: 'look at my ass' },
      { n: 20, text: 'Full-body nude photo. Say “I belong to ruinexpose.com”.', proof: 'photo', publish: 'twitter', say: 'I belong to ruinexpose.com' }
    ]
  },
  {
    id: 'toilet',
    label: 'Toilet',
    labelEn: 'Toilet',
    color: '#38bdf8',
    tasks: [
      { n: 1, text: 'Lick the toilet seat while saying “I like licking the ruinexpose bathroom”.', proof: 'video', publish: 'twitter', say: 'I like licking the ruinexpose bathroom' },
      { n: 2, text: 'Drink a glass of your piss. Say “I love my piss”.', proof: 'video', publish: 'upload', say: 'I love my piss' },
      { n: 3, text: 'Kiss the toilet seat while saying “I like kissing the bathroom”.', proof: 'video', publish: 'twitter', say: 'I like kissing the bathroom' },
      { n: 4, text: 'On your knees with your face pressed to the seat for 40 seconds. Say “I am a bathroom dog”.', proof: 'video', publish: 'upload', say: 'I am a bathroom dog' },
      { n: 5, text: 'Lick the bathroom floor for 30 seconds. Say “the floor tastes good”.', proof: 'video', publish: 'upload', say: 'the floor tastes good' },
      { n: 6, text: 'On all fours smelling the toilet. Say “I like smelling the bathroom”.', proof: 'video', publish: 'upload', say: 'I like smelling the bathroom' },
      { n: 7, text: 'On your knees with your tongue out in front of the toilet. Say “I want to lick it”.', proof: 'photo', publish: 'twitter', say: 'I want to lick it' },
      { n: 8, text: 'Lick the seat on all fours. Say “I am the bathroom dog”.', proof: 'video', publish: 'upload', say: 'I am the bathroom dog' },
      { n: 9, text: 'Put your face inside the toilet and say “I like it”.', proof: 'photo', publish: 'upload', say: 'I like it' },
      { n: 10, text: 'Smell the toilet and take a selfie with your tongue out. Say “it smells good”.', proof: 'photo', publish: 'twitter', say: 'it smells good' },
      { n: 11, text: 'On your knees licking the bathroom floor. Say “I am filthy”.', proof: 'video', publish: 'upload', say: 'I am filthy' },
      { n: 12, text: 'On all fours with your face close to the toilet. Say “look at me”.', proof: 'photo', publish: 'upload', say: 'look at me' },
      { n: 13, text: 'Lick the seat for 30 seconds straight. Say “I love it”.', proof: 'video', publish: 'twitter', say: 'I love it' },
      { n: 14, text: 'Selfie with your face very close to the toilet and your tongue out. Say “I want to lick it”.', proof: 'photo', publish: 'upload', say: 'I want to lick it' },
      { n: 15, text: 'On your knees with your hands behind your back in front of the toilet. Say “I am a dog”.', proof: 'photo', publish: 'upload', say: 'I am a dog' },
      { n: 16, text: 'Lick the rim of the toilet. Say “it tastes good”.', proof: 'video', publish: 'upload', say: 'it tastes good' },
      { n: 17, text: 'On all fours with your face on the bathroom floor. Say “I am the dog of ruinexpose”.', proof: 'video', publish: 'twitter', say: 'I am the dog of ruinexpose' },
      { n: 18, text: 'Smell the toilet and write “toilet slut” on your body.', proof: 'photo', publish: 'upload', say: '' },
      { n: 19, text: 'On your knees licking the seat with your eyes closed. Say “I like it”.', proof: 'video', publish: 'upload', say: 'I like it' },
      { n: 20, text: 'Close-up photo of your tongue touching the seat. Say “watch me lick”. Post on Twitter mentioning ruinexpose.com', proof: 'photo', publish: 'twitter', say: 'watch me lick' }
    ]
  },
  {
    id: 'diaper',
    label: 'Diaper',
    labelEn: 'Diaper',
    color: '#a3e635',
    tasks: [
      { n: 1, text: 'Diaper + on all fours. Say “I am a ruinexpose baby”.', proof: 'video', publish: 'twitter', say: 'I am a ruinexpose baby' },
      { n: 2, text: 'On your knees in a diaper with your tongue out. Say “I am a dirty baby”.', proof: 'photo', publish: 'upload', say: 'I am a dirty baby' },
      { n: 3, text: 'Mirror selfie wearing only a diaper. Say “look at me”.', proof: 'photo', publish: 'twitter', say: 'look at me' },
      { n: 4, text: 'On all fours in a diaper with something in your ass. Say “I have something in my ass”.', proof: 'photo', publish: 'upload', say: 'I have something in my ass' },
      { n: 5, text: 'On your knees smelling the diaper. Say “I like smelling my diaper”.', proof: 'video', publish: 'upload', say: 'I like smelling my diaper' },
      { n: 6, text: 'Write “ruinexpose baby” on your body and take a photo in a diaper.', proof: 'photo', publish: 'twitter', say: '' },
      { n: 7, text: 'On all fours moving in the diaper. Say “I am a baby”.', proof: 'video', publish: 'upload', say: 'I am a baby' },
      { n: 8, text: 'On your knees in the diaper with your hands behind your back. Say “look at me”.', proof: 'photo', publish: 'upload', say: 'look at me' },
      { n: 9, text: 'Selfie in the diaper with your tongue out. Say “I am a baby slut”.', proof: 'photo', publish: 'twitter', say: 'I am a baby slut' },
      { n: 10, text: 'On all fours licking the floor in a diaper. Say “babies lick the floor”.', proof: 'video', publish: 'upload', say: 'babies lick the floor' },
      { n: 11, text: 'On your knees smelling your feet in a diaper. Say “I like my feet”.', proof: 'photo', publish: 'upload', say: 'I like my feet' },
      { n: 12, text: 'Full-body photo wearing only a diaper. Say “I am the baby of ruinexpose”.', proof: 'photo', publish: 'twitter', say: 'I am the baby of ruinexpose' },
      { n: 13, text: 'On all fours with your face on the floor in a diaper. Say “I am a baby”.', proof: 'photo', publish: 'upload', say: 'I am a baby' },
      { n: 14, text: 'On your knees in the diaper with your mouth open. Say “look at me”.', proof: 'photo', publish: 'upload', say: 'look at me' },
      { n: 15, text: 'Video on all fours in a diaper. Say “woof I am a baby”.', proof: 'video', publish: 'upload', say: 'woof I am a baby' },
      { n: 16, text: 'Bathroom selfie wearing only a diaper. Say “I am in the bathroom in a diaper”.', proof: 'photo', publish: 'twitter', say: 'I am in the bathroom in a diaper' },
      { n: 17, text: 'On your knees licking the floor in a diaper. Say “I like it”.', proof: 'video', publish: 'upload', say: 'I like it' },
      { n: 18, text: 'Write “diaper slut” on your forehead and take a selfie.', proof: 'photo', publish: 'twitter', say: '' },
      { n: 19, text: 'On all fours in a diaper and socks. Say “I am a baby”.', proof: 'photo', publish: 'upload', say: 'I am a baby' },
      { n: 20, text: 'On your knees in the diaper with your face pressed to the floor. Say “I am the baby of ruinexpose”.', proof: 'photo', publish: 'twitter', say: 'I am the baby of ruinexpose' }
    ]
  },
  {
    id: 'cuckold',
    label: 'Cuckold',
    labelEn: 'Cuckold',
    color: '#f97316',
    tasks: [
      { n: 1, text: 'On your knees with your tongue out. Say “I am a ruinexpose cuckold”.', proof: 'video', publish: 'twitter', say: 'I am a ruinexpose cuckold' },
      { n: 2, text: 'Write “cuckold” on your body and take a selfie. Say “I like being cheated on”.', proof: 'photo', publish: 'upload', say: 'I like being cheated on' },
      { n: 3, text: 'On all fours saying “my wife cheats on me and I like it”.', proof: 'video', publish: 'twitter', say: 'my wife cheats on me and I like it' },
      { n: 4, text: 'On your knees smelling the floor and saying “I am a dirty cuckold”.', proof: 'video', publish: 'upload', say: 'I am a dirty cuckold' },
      { n: 5, text: 'Selfie with “ruinexpose cuckold” written on your forehead.', proof: 'photo', publish: 'twitter', say: '' },
      { n: 6, text: 'On your knees with your hands behind your back and your face on the floor. Say “I am a cuckold”.', proof: 'photo', publish: 'upload', say: 'I am a cuckold' },
      { n: 7, text: 'Video on your knees saying “I love being cheated on”.', proof: 'video', publish: 'twitter', say: 'I love being cheated on' },
      { n: 8, text: 'On all fours with your face on the floor. Say “look at me, I am a cuckold”.', proof: 'photo', publish: 'upload', say: 'look at me, I am a cuckold' },
      { n: 9, text: 'Write “happy cuckold” on your chest and take a photo. Say “I am happy being a cuckold”.', proof: 'photo', publish: 'upload', say: 'I am happy being a cuckold' },
      { n: 10, text: 'On your knees licking the floor while saying “I am a cuckold”.', proof: 'video', publish: 'upload', say: 'I am a cuckold' },
      { n: 11, text: 'Mirror selfie with your mouth open. Say “I am a ruinexpose cuckold”.', proof: 'photo', publish: 'twitter', say: 'I am a ruinexpose cuckold' },
      { n: 12, text: 'On your knees with your face pressed to the floor for 40 seconds. Say “I like being a cuckold”.', proof: 'video', publish: 'upload', say: 'I like being a cuckold' },
      { n: 13, text: 'Write “I am a cuckold” on your body and take a photo.', proof: 'photo', publish: 'twitter', say: '' },
      { n: 14, text: 'On all fours saying “I want to be cheated on”.', proof: 'video', publish: 'upload', say: 'I want to be cheated on' },
      { n: 15, text: 'On your knees with your legs open and your tongue out. Say “look at me, I am a cuckold”.', proof: 'photo', publish: 'upload', say: 'look at me, I am a cuckold' },
      { n: 16, text: '20-second video saying “I like my wife cheating on me”.', proof: 'video', publish: 'twitter', say: 'I like my wife cheating on me' },
      { n: 17, text: 'Selfie with “cuckold” written on your forehead. Say “I am a cuckold”.', proof: 'photo', publish: 'upload', say: 'I am a cuckold' },
      { n: 18, text: 'On your knees smelling socks and saying “I am a dirty cuckold”.', proof: 'video', publish: 'upload', say: 'I am a dirty cuckold' },
      { n: 19, text: 'On all fours with your face on the floor. Say “I am the cuckold of ruinexpose”.', proof: 'photo', publish: 'twitter', say: 'I am the cuckold of ruinexpose' },
      { n: 20, text: 'Full-body photo with “cuckold of ruinexpose.com” written on you. Post on Twitter.', proof: 'photo', publish: 'twitter', say: '' }
    ]
  }
];

function getDiceMode(modeId) {
  var id = String(modeId || '').toLowerCase();
  for (var i = 0; i < DICE_MODES.length; i++) {
    if (DICE_MODES[i].id === id) return DICE_MODES[i];
  }
  return DICE_MODES[0];
}

/** Stable catalog id for a mode face — never crosses modalities. */
function diceCatalogTaskId(modeId, face) {
  var mode = getDiceMode(modeId);
  var n = Math.max(1, Math.min(20, Math.floor(Number(face) || 0) || 1));
  return 'dice_' + mode.id + '_' + n;
}

function shuffleInPlace(arr) {
  var a = Array.isArray(arr) ? arr.slice() : [];
  for (var i = a.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var tmp = a[i];
    a[i] = a[j];
    a[j] = tmp;
  }
  return a;
}

/** Fresh shuffle bag of faces 1–20 for one modality. */
function createDiceShuffleBag(modeId) {
  var mode = getDiceMode(modeId);
  var faces = mode.tasks.map(function (t) { return Number(t.n); }).filter(function (n) {
    return n >= 1 && n <= 20;
  });
  while (faces.length < 20) faces.push(faces.length + 1);
  faces = faces.slice(0, 20);
  return {
    mode_id: mode.id,
    remaining: shuffleInPlace(faces),
    drawn: [],
    cycle: 1
  };
}

/**
 * Draw next face without replacement. When exhausted, reshuffle a new cycle.
 * Mutates bag. Returns { face, bag, reshuffled }.
 */
function drawDiceShuffleBag(bag, modeId) {
  var mode = getDiceMode(modeId || (bag && bag.mode_id) || 'basic');
  var state = bag && typeof bag === 'object' ? bag : null;
  if (!state || String(state.mode_id || '') !== mode.id || !Array.isArray(state.remaining)) {
    state = createDiceShuffleBag(mode.id);
  }
  var reshuffled = false;
  if (!state.remaining.length) {
    var prevDrawn = Array.isArray(state.drawn) ? state.drawn.slice() : [];
    state = createDiceShuffleBag(mode.id);
    state.cycle = (Number(bag && bag.cycle) || 0) + 1;
    // Avoid immediately repeating the last drawn face of the prior cycle when possible.
    if (prevDrawn.length && state.remaining.length > 1) {
      var last = prevDrawn[prevDrawn.length - 1];
      if (Number(state.remaining[0]) === Number(last)) {
        var swap = state.remaining.splice(1, 1)[0];
        state.remaining.push(state.remaining.shift());
        state.remaining[state.remaining.length - 1] = swap;
      }
    }
    reshuffled = true;
  }
  var face = Number(state.remaining.shift());
  if (!Array.isArray(state.drawn)) state.drawn = [];
  state.drawn.push(face);
  state.mode_id = mode.id;
  return { face: face, bag: state, reshuffled: reshuffled };
}

function mapDiceProofMeta(proof, publish) {
  var p = String(proof || 'photo').toLowerCase();
  var pub = String(publish || 'upload').toLowerCase();
  if (p !== 'photo' && p !== 'video' && p !== 'text') p = 'photo';
  // Delivery is private by default. Twitter/X catalog hints become voluntary wall posts —
  // never auto-post to external platforms.
  var destination = (pub === 'twitter' || pub === 'wall' || pub === 'wall_post') ? 'wall' : 'private';
  var proofType = p;
  if (destination === 'wall' && p === 'photo') proofType = 'wall_post';
  else if (destination === 'private' && p !== 'text') proofType = p; // photo | video
  var submissionType = p === 'video' ? 'video_upload' : (p === 'text' ? 'text_form' : 'photo_upload');
  if (destination === 'wall') submissionType = 'wall_post_form';
  if (destination === 'private' && p !== 'text') {
    // Explicit private evidence form (media), distinct from wall composer messaging.
    if (proofType !== 'video' && proofType !== 'photo') proofType = 'private_proof';
  }
  return {
    proof_type: proofType,
    submission_type: submissionType,
    destination: destination,
    proof_kind: p,
    publish: destination === 'wall' ? 'wall' : 'upload'
  };
}

function pickDiceModeRoll(modeId, face) {
  var mode = getDiceMode(modeId);
  var n = Math.max(1, Math.min(20, Math.floor(Number(face) || 0)));
  if (!n) n = 1 + Math.floor(Math.random() * 20);
  var task = null;
  for (var i = 0; i < mode.tasks.length; i++) {
    if (Number(mode.tasks[i].n) === n) { task = mode.tasks[i]; break; }
  }
  if (!task) task = mode.tasks[n - 1] || mode.tasks[0];
  var meta = mapDiceProofMeta(task.proof || 'photo', task.publish || 'upload');
  var catalogId = diceCatalogTaskId(mode.id, n);
  return {
    mode: mode.id,
    mode_id: mode.id,
    mode_label: mode.label,
    face: n,
    face_idx: n,
    text: task.text,
    proof: meta.proof_kind,
    proof_type: meta.proof_type,
    submission_type: meta.submission_type,
    destination: meta.destination,
    publish: meta.publish,
    catalog_publish: task.publish || 'upload',
    say: task.say || '',
    task: task.text,
    task_id: catalogId,
    catalog_task_id: catalogId,
    wear: mode.label,
    pose: 'Face ' + n,
    proof_text: task.text
  };
}

/** Draw from a shuffle bag, then resolve the catalog roll for that face. */
function pickDiceModeRollFromBag(modeId, bag) {
  var drawn = drawDiceShuffleBag(bag, modeId);
  var roll = pickDiceModeRoll(modeId, drawn.face);
  roll.bag = drawn.bag;
  roll.bag_reshuffled = !!drawn.reshuffled;
  roll.bag_remaining = (drawn.bag && drawn.bag.remaining && drawn.bag.remaining.length) || 0;
  return roll;
}

function buildDiceTaskCaption(roll) {
  roll = roll || {};
  var meta = mapDiceProofMeta(roll.proof || roll.proof_kind || roll.proof_type, roll.publish || roll.destination);
  var lines = [
    'MODE: ' + String(roll.mode_label || roll.mode || roll.mode_id || ''),
    'FACE: ' + String(roll.face || ''),
    'TASK: ' + String(roll.text || roll.task || '')
  ];
  if (roll.say) lines.push('SAY: ' + String(roll.say));
  lines.push('PROOF: ' + String(meta.proof_kind || roll.proof || 'photo').toUpperCase());
  if (meta.destination === 'wall') lines.push('DESTINATION: Voluntary Wall post (private by default until you publish)');
  else lines.push('DESTINATION: Private proof upload');
  return lines.join('\n');
}

/**
 * Uniform assignment schema for Exposure Dice tasks.
 * Preserves catalog identity from roll → completion.
 */
function buildDiceTaskSchema(roll, opts) {
  roll = roll || {};
  opts = opts || {};
  var modeId = String(roll.mode_id || roll.mode || opts.mode_id || opts.diceMode || 'basic');
  var face = Math.max(1, Math.min(20, Number(roll.face || opts.diceFace || 0) || 1));
  var resolved = pickDiceModeRoll(modeId, face);
  var text = String(roll.text || roll.task || resolved.text || '');
  var caption = buildDiceTaskCaption(Object.assign({}, resolved, roll, { text: text }));
  var now = Number(opts.created_at || opts.createdAt || Date.now()) || Date.now();
  var status = String(opts.status || 'assigned').toLowerCase();
  var catalogId = String(roll.catalog_task_id || roll.task_id || resolved.catalog_task_id);
  return {
    task_id: catalogId,
    catalog_task_id: catalogId,
    mode_id: resolved.mode_id,
    diceMode: resolved.mode_id,
    diceFace: face,
    task_title: String(opts.task_title || opts.title || ('Dice ' + resolved.mode_label + ' · ' + face)),
    task_description: String(opts.task_description || opts.desc || caption),
    proof_type: String(opts.proof_type || resolved.proof_type),
    submission_type: String(opts.submission_type || resolved.submission_type),
    destination: String(opts.destination || resolved.destination),
    status: status,
    created_at: now,
    completed_at: opts.completed_at || opts.completedAt || null,
    // Compatibility mirrors used by the shared game-task store:
    title: String(opts.title || opts.task_title || ('Dice ' + resolved.mode_label + ' · ' + face)),
    desc: String(opts.desc || opts.task_description || caption),
    instructions: String(opts.instructions || opts.desc || opts.task_description || caption),
    proof: text,
    proof_kind: resolved.proof,
    say: resolved.say || '',
    publish: resolved.publish,
    wear: resolved.mode_label,
    pose: 'Face ' + face,
    requireMedia: opts.requireMedia !== false,
    taskKind: '',
    challengeId: null,
    confession: false
  };
}

/** Legacy 3-dice WEAR/POSE/PROOF rows (or Spanish browser-translated labels). */
function looksLikeLegacyDiceEvidence(task) {
  if (!task || typeof task !== 'object') return false;
  if (task.wear || task.pose || task.proof) return true;
  var blob = [task.desc, task.instructions, task.title, task.task_description].map(function (x) {
    return String(x || '');
  }).join('\n');
  if (/\b(WEAR|POSE|PROOF|WHERE)\s*:/i.test(blob)) return true;
  if (/\b(VESTIMENTA|PRUEBA|D[OÓ]NDE)\s*:/i.test(blob)) return true;
  if (/^(Dice|Dados)\s+\d{1,2}\s*[-–]\s*\d{1,2}\s*[-–]\s*\d{1,2}\b/i.test(String(task.title || ''))) return true;
  return false;
}

function inferLegacyDiceProofType(task) {
  var prior = String((task && task.proof_type) || '').toLowerCase();
  if (prior === 'photo' || prior === 'video' || prior === 'wall_post' || prior === 'private_proof') return prior;
  var blob = [task && task.desc, task && task.instructions, task && task.proof, task && task.proof_text]
    .map(function (x) { return String(x || '').toLowerCase(); })
    .join('\n');
  if (/\bvideo\b|\bclip\b|\b30 seconds on video\b|\bsegundos en v[ií]deo\b/.test(blob)) return 'video';
  return 'photo';
}

function rebuildLegacyDiceCaption(task) {
  var lines = [];
  if (task && task.wear) lines.push('WEAR: ' + String(task.wear));
  if (task && task.pose) lines.push('POSE: ' + String(task.pose));
  if (task && task.proof) lines.push('PROOF: ' + String(task.proof));
  if (task && task.where) lines.push('WHERE: ' + String(task.where));
  return lines.join('\n');
}

/**
 * Detect catalog / legacy dice evidence rows — including ones polluted with
 * confession/comment challenge ids while still showing WEAR/POSE/PROOF text.
 */
function isDiceCatalogEvidenceTask(task) {
  if (!task || typeof task !== 'object') return false;
  if (String(task.gameId || task.game || '') !== 'dice') return false;
  if (task.rewardKind === 'pin_new_publication' || task.autoPin) return false;
  var mode = String(task.mode_id || task.diceMode || task.mode || '');
  var face = Number(task.diceFace || task.face || 0) || 0;
  var catalog = String(task.catalog_task_id || task.task_id || '');
  if (mode && face >= 1 && face <= 20) return true;
  if (/^dice_[a-z]+_\d{1,2}$/i.test(catalog)) return true;
  if (/^dice_legacy_/i.test(catalog)) return true;
  // Legacy 3-dice evidence must win even when proof_type was overwritten to confession.
  if (looksLikeLegacyDiceEvidence(task)) return true;
  var pt = String(task.proof_type || '').toLowerCase();
  if (pt === 'photo' || pt === 'video' || pt === 'wall_post' || pt === 'private_proof') {
    if (task.wear || task.pose || task.proof) return true;
  }
  return false;
}

function sanitizeDiceTaskRecord(task) {
  if (!isDiceCatalogEvidenceTask(task)) return { task: task, changed: false, issues: [] };
  var issues = [];
  var modeId = String(task.mode_id || task.diceMode || task.mode || '');
  var faceRaw = Number(task.diceFace || task.face || 0) || 0;
  var hasCatalogIdentity = !!(modeId && faceRaw >= 1 && faceRaw <= 20);
  var next = Object.assign({}, task);
  var cid = String(next.challengeId || '');
  if (
    cid === 'confess_something' ||
    cid === 'defeat_text' ||
    String(next.taskKind || '') === 'confess' ||
    next.confession === true ||
    String(next.proof_type || '') === 'confession'
  ) {
    issues.push('confession_pollution');
  }
  if (cid === 'comment_on_3_random_posts' || String(next.taskKind || '') === 'comment_posts') {
    issues.push('comment_pollution');
  }
  if (cid.indexOf('wear_') === 0 || cid.indexOf('move_') === 0 || String(next.taskKind || '') === 'self_confirm' || String(next.proof_type || '') === 'self_confirm') {
    issues.push('self_confirm_pollution');
  }

  // Legacy WEAR/POSE/PROOF rows: keep the rolled text; only strip wrong open-target markers.
  if (!hasCatalogIdentity) {
    var priorProofLegacy = String(next.proof_type || '').toLowerCase();
    var proofTypeLegacy = inferLegacyDiceProofType(next);
    if (priorProofLegacy && priorProofLegacy !== proofTypeLegacy && (priorProofLegacy === 'confession' || priorProofLegacy === 'self_confirm' || priorProofLegacy === 'comment_posts' || priorProofLegacy === 'humiliating_answer')) {
      issues.push('incompatible_proof_type');
    }
    if (!next.catalog_task_id && !next.task_id) {
      issues.push('missing_task_id');
      var legacyKey = String(next.sessionId || next.id || Date.now()).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || String(Date.now());
      next.catalog_task_id = 'dice_legacy_' + legacyKey;
      next.task_id = next.catalog_task_id;
    }
    var caption = rebuildLegacyDiceCaption(next);
    if (caption) {
      if (!next.desc || !/\b(WEAR|POSE|PROOF|VESTIMENTA|PRUEBA)\s*:/i.test(String(next.desc))) next.desc = next.desc || caption;
      if (!next.instructions || !/\b(WEAR|POSE|PROOF|VESTIMENTA|PRUEBA)\s*:/i.test(String(next.instructions))) {
        next.instructions = next.instructions || next.desc || caption;
      }
    }
    next.proof_type = proofTypeLegacy;
    next.proof_kind = proofTypeLegacy === 'video' ? 'video' : 'photo';
    next.submission_type = next.submission_type || (proofTypeLegacy === 'video' ? 'video' : 'photo');
    next.destination = next.destination || 'private';
    next.requireMedia = true;
    next.taskKind = '';
    next.challengeId = null;
    next.confession = false;
    next.created_at = next.created_at || next.createdAt || Date.now();
    next.completed_at = next.completed_at || next.completedAt || null;
    return {
      task: next,
      changed: issues.length > 0 || priorProofLegacy !== proofTypeLegacy || cid !== '',
      issues: issues
    };
  }

  var face = Math.max(1, Math.min(20, faceRaw));
  // Always rebuild proof/destination from the catalog face — never trust polluted opts.
  var schema = buildDiceTaskSchema({ mode: modeId, face: face, text: task.proof || task.text }, {
    title: task.title,
    desc: task.desc,
    status: task.status,
    created_at: task.created_at || task.createdAt,
    completed_at: task.completed_at || task.completedAt
  });
  if (!next.catalog_task_id && !next.task_id) issues.push('missing_task_id');
  if (String(next.mode_id || next.diceMode || '') && String(next.mode_id || next.diceMode || '') !== modeId) {
    issues.push('wrong_mode');
  }
  var priorProof = String(next.proof_type || '').toLowerCase();
  if (priorProof && priorProof !== String(schema.proof_type || '').toLowerCase() && (priorProof === 'confession' || priorProof === 'self_confirm' || priorProof === 'comment_posts')) {
    issues.push('incompatible_proof_type');
  }
  next.task_id = schema.task_id;
  next.catalog_task_id = schema.catalog_task_id;
  next.mode_id = schema.mode_id;
  next.diceMode = schema.diceMode;
  next.diceFace = schema.diceFace;
  next.task_title = schema.task_title;
  next.task_description = schema.task_description;
  next.proof_type = schema.proof_type;
  next.submission_type = schema.submission_type;
  next.destination = schema.destination;
  next.created_at = next.created_at || next.createdAt || schema.created_at;
  next.completed_at = next.completed_at || next.completedAt || null;
  next.title = next.title || schema.title;
  next.desc = next.desc || schema.desc;
  next.instructions = next.instructions || schema.instructions;
  next.proof = next.proof || schema.proof;
  next.proof_kind = schema.proof_kind;
  next.say = next.say || schema.say;
  next.publish = schema.publish;
  next.wear = next.wear || schema.wear;
  next.pose = next.pose || schema.pose;
  next.requireMedia = true;
  next.taskKind = '';
  next.challengeId = null;
  next.confession = false;
  return { task: next, changed: issues.length > 0 || priorProof !== String(schema.proof_type || '').toLowerCase(), issues: issues };
}

  return {
    DICE_MODES: DICE_MODES,
    getDiceMode: getDiceMode,
    diceCatalogTaskId: diceCatalogTaskId,
    createDiceShuffleBag: createDiceShuffleBag,
    drawDiceShuffleBag: drawDiceShuffleBag,
    pickDiceModeRoll: pickDiceModeRoll,
    pickDiceModeRollFromBag: pickDiceModeRollFromBag,
    mapDiceProofMeta: mapDiceProofMeta,
    buildDiceTaskCaption: buildDiceTaskCaption,
    buildDiceTaskSchema: buildDiceTaskSchema,
    isDiceCatalogEvidenceTask: isDiceCatalogEvidenceTask,
    sanitizeDiceTaskRecord: sanitizeDiceTaskRecord,
    DICE_FREE_USES: 5,
    DICE_DAILY_TASK_GOAL: 5,
    DICE_DAILY_WINDOW_MS: 12 * 60 * 60 * 1000,
    DICE_DAILY_COINS: 10,
    DICE_PROGRESSIVE_TASK_MAX: 15
  };
});
