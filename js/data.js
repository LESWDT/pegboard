/* Pegboard data: peg words, lessons, word banks. Edit freely; app.js reads window.PB_DATA. */
window.PB_DATA = (() => {
  // The owner's own 1-100 peg list. Index 0 is peg 1.
  const pegs = 'Tie,Noah,Mo,Rye,Law,Shoe,Cow,Ivy,Bee,Toes,Tot,Tin,Tomb,Tire,Towel,Dish,Tack,Dove,Tub,Nose,Net,Nun,Name,Nero,Nail,Notch,Neck,Knife,Knob,Mice,Mat,Moon,Mummy,Mower,Mule,Match,Mug,Movie,Mop,Rose,Rod,Rain,Ram,Rower,Roll,Roach,Rock,Roof,Rope,Lace,Lot,Lion,Loom,Lure,Lily,Leech,Log,Lava,Lip,Cheese,Sheet,Chain,Chum,Cherry,Jail,Choo choo,Chalk,Chef,Ship,Case,Cot,Coin,Comb,Car,Coal,Cage,Coke,Cave,Cob,Fez,Fit,Phone,Foam,Fur,File,Fish,Fog,Fife,Fob,Bus,Bat,Bone,Bum,Bear,Bell,Beach,Book,Puff,Pipe,Thesis'.split(',');
  // Pairs that start with 0 (00-09), for long numbers: s + the digit's sound.
  const zeroPegs = 'Sauce,Suit,Sun,Sumo,Sari,Seal,Sushi,Sock,Sofa,Soap'.split(',');

  // The sound code. Index is the digit.
  const code = [
    { s: 's, z', each: ['s', 'z', 'soft c'], aid: 'Zero starts with the z sound.' },
    { s: 't, d', each: ['t', 'd'], aid: 'A written t has one downstroke.' },
    { s: 'n', each: ['n'], aid: 'n has two downstrokes.' },
    { s: 'm', each: ['m'], aid: 'm has three downstrokes.' },
    { s: 'r', each: ['r'], aid: 'The word "four" ends in r.' },
    { s: 'l', each: ['l'], aid: 'L is the Roman numeral for 50.' },
    { s: 'j, sh, ch', each: ['j', 'sh', 'ch', 'soft g'], aid: 'A written J is close to a mirrored 6.' },
    { s: 'k, hard g', each: ['k', 'hard c', 'hard g'], aid: 'A capital K can be drawn from two 7s.' },
    { s: 'f, v', each: ['f', 'v'], aid: 'A handwritten f has two loops, like 8.' },
    { s: 'p, b', each: ['p', 'b'], aid: 'p is a mirrored 9.' },
  ];

  // Card words: suit letter + the sound of the number (ace 1, ten 0). Courts are fixed pictures.
  const cardWords = {};
  const suits = {
    C: 'Cot,Coin,Comb,Car,Coal,Cage,Coke,Cave,Cob,Case,Club,Crown,Castle',
    H: 'Hat,Hen,Ham,Hair,Hill,Hedge,Hook,Hive,Hoop,Hose,Heart,Harp,Helmet',
    S: 'Suit,Sun,Sumo,Sari,Seal,Sushi,Sock,Sofa,Soap,Sauce,Spade,Sceptre,Sword',
    D: 'Dot,Dune,Dime,Door,Doll,Ditch,Duck,Diva,Dip,Dice,Diamond,Duchess,Dragon',
  };
  const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  for (const k in suits) suits[k].split(',').forEach((w, i) => { cardWords[ranks[i] + k] = w; });

  const words = ('anchor,apple,arrow,backpack,balloon,banana,barrel,basket,bathtub,battery,bicycle,blanket,bottle,bridge,broom,bucket,butterfly,button,cactus,camera,candle,cannon,carpet,carrot,castle,chimney,cigar,clock,cloud,compass,cookie,crown,curtain,dinosaur,dolphin,donkey,drum,eagle,elephant,envelope,feather,fence,flag,flute,fork,fountain,frog,giraffe,glove,guitar,hammer,hammock,helmet,honey,iceberg,igloo,jacket,jelly,kettle,key,kite,ladder,lantern,lemon,lighthouse,lizard,magnet,mirror,monkey,mountain,mushroom,necklace,needle,octopus,onion,owl,paintbrush,pancake,parachute,parrot,peanut,pencil,penguin,piano,pillow,pineapple,pirate,pizza,pumpkin,puppet,pyramid,rabbit,radio,rainbow,robot,rocket,saddle,sandwich,scissors,shark,skateboard,snowman,spider,sponge,spoon,squirrel,statue,suitcase,sunflower,sword,telescope,tent,tiger,toaster,tomato,tractor,trumpet,turtle,umbrella,vase,violin,volcano,wagon,waterfall,whale,wheelbarrow,whistle,window,wizard,zebra,zipper,springbok,meerkat,baobab,vuvuzela,biltong,bakkie,rusk,protea,kudu,ostrich,windmill,canoe,dice,trophy,scarf,candyfloss,doorbell,hosepipe,toothbrush,lawnmower,chessboard,trampoline,snorkel,padlock,thermometer,microphone,sausage,avocado,crocodile,hedgehog').split(',');

  const firstNames = 'Thabo:m,Lerato:f,Sipho:m,Naledi:f,Pieter:m,Annelie:f,Johan:m,Marlize:f,Ayesha:f,Imran:m,Priya:f,Kavish:m,Daniel:m,Sarah:f,Michael:m,Emma:f,James:m,Olivia:f,Carlos:m,Sofia:f,Kenji:m,Yuki:f,Liam:m,Chloe:f,Ahmed:m,Fatima:f,Lukas:m,Hannah:f,Zanele:f,Bongani:m,Nomsa:f,Riaan:m,Elmarie:f,Tumelo:m,Grace:f,Oscar:m,Ruth:f,Victor:m,Hugo:m,Nina:f'.split(',').map(x => x.split(':'));
  const lastNames = 'Botha,Nkosi,Naidoo,Smith,van Wyk,Dlamini,Pillay,Mokoena,Fourie,Khumalo,Jacobs,Patel,Meyer,Zulu,Coetzee,Williams,Ndlovu,Venter,Adams,Mahlangu,Brown,Garcia,Tanaka,Muller,Rossi,Cohen,Murphy,Petrov,Silva,Jansen'.split(',');

  // [foreign word, meaning, ...other accepted answers]
  const v = s => s.split(',').map(x => x.split(':'));
  const vocab = {
    es: { name: 'Spanish', words: v('perro:dog,gato:cat,casa:house,libro:book,mesa:table,silla:chair,ventana:window,puerta:door,zapato:shoe,sombrero:hat,manzana:apple,pan:bread,leche:milk,queso:cheese,agua:water,fuego:fire,árbol:tree,flor:flower,luna:moon,sol:sun,estrella:star,río:river,montaña:mountain,playa:beach,camino:road:path,coche:car,tren:train,barco:boat:ship,pájaro:bird,pez:fish,caballo:horse,vaca:cow,cerdo:pig,pollo:chicken,huevo:egg,llave:key,reloj:clock:watch,cuchara:spoon,cuchillo:knife,camisa:shirt') },
    zu: { name: 'isiZulu', words: v('inja:dog,ikati:cat,indlu:house,incwadi:book:letter,amanzi:water,umlilo:fire,isinkwa:bread,ubisi:milk,inyama:meat,iqanda:egg,ilanga:sun:day,inyanga:moon:month,inkanyezi:star,umfula:river,intaba:mountain,imoto:car,inyoni:bird,inhlanzi:fish,ihhashi:horse,inkomo:cow,isihlalo:chair,itafula:table,umnyango:door,ifasitela:window,isicathulo:shoe,isigqoko:hat,imali:money,isikole:school,ingane:child,isihlahla:tree,umgwaqo:road,isandla:hand,ikhanda:head,indlebe:ear,ikhala:nose,umlomo:mouth,izinyo:tooth,ibhola:ball,isipuni:spoon,ummese:knife') },
  };

  // Lessons. Tokens: {peg:N} inserts a peg word, {pegs:A-B} a peg table, {code} the sound table.
  const lessons = [
    { id: 'attention', stage: 'Foundations', title: 'Attention comes first', sub: 'Why things slip, and a baseline test', unlocks: 'baseline', body: `
<p>Most forgetting is not forgetting at all. The thing never went in. You put the keys down while thinking about something else, so later there is nothing to recall.</p>
<p>A trained memory rests on two habits:</p>
<ul><li><b>Notice on purpose.</b> For one second, give the thing your full attention.</li><li><b>Tie it to something you already know.</b> A new fact with nothing attached floats away. A fact hooked to a strong picture stays.</li></ul>
<p>Every technique in this course is a way of doing those two things quickly and on demand.</p>
<div class="tip"><b>Before you learn anything,</b> take a baseline test: 12 words, in order, using whatever you do today. You will see the difference later on the Progress tab.</div>` },
    { id: 'pictures', stage: 'Foundations', title: 'Pictures that stick', sub: 'Four ways to make an image hard to lose', unlocks: 'pairs', body: `
<p>Your mind keeps what is strange and lets the ordinary go. So when you join two things, build a picture that could never happen.</p>
<ul><li><b>Wrong size.</b> Make one thing gigantic.</li><li><b>Too many.</b> Thousands instead of one.</li><li><b>Action.</b> Things crash, pour, explode, chase. Movement beats a still image.</li><li><b>Swapped roles.</b> Let one thing do the other's job.</li></ul>
<div class="ex"><b>Kettle and giraffe.</b> Weak: a giraffe standing next to a kettle. Strong: you tip an enormous kettle and hundreds of tiny giraffes pour out of the spout into your cup.</div>
<p>Really see it for a second. It does not need to be a perfect image, only a clear flash. Put yourself in the picture when you can.</p>` },
    { id: 'link', stage: 'Foundations', title: 'The link', sub: 'Hold a list in order', unlocks: 'link', body: `
<p>To hold a list in order, link each item to the next one, and only the next one. Never try to hold the whole list at once.</p>
<div class="ex">List: <b>ladder, honey, drum, penguin</b>.<br>Ladder to honey: you climb a ladder and every rung drips honey over your hands.<br>Honey to drum: you beat a huge jar of honey like a drum and it splashes everywhere.<br>Drum to penguin: a giant drum rolls downhill with penguins sliding off it.</div>
<p>To recall, start at the first item. Each picture hands you the next one. Run it backwards too; it works both ways.</p>
<div class="tip">If you lose an item, the picture before it was too ordinary. Remake that one picture, wilder.</div>
<p>The first item needs an anchor. Link it to the subject of the list, or to yourself.</p>` },
    { id: 'code', stage: 'Numbers into pictures', title: 'Sounds for digits', sub: 'The code that turns numbers into words', unlocks: 'code', body: `
<p>Numbers are hard to picture. So each digit gets a consonant sound, and numbers turn into words you can see.</p>
{code}
<ul><li><b>Sound, not spelling.</b> "Phone" is f + n, so 82. "Knife" starts with an n sound, so 28.</li><li><b>Vowels are free,</b> and so are w, h and y. They fill out the word and count for nothing.</li><li><b>A doubled letter counts once</b> when it makes one sound: "butter" is b + t + r, so 914.</li></ul>
<p>Learn the ten sounds until they are instant. Everything after this is built on them.</p>` },
    { id: 'pegs10', stage: 'Numbers into pictures', title: 'Your first ten pegs', sub: 'A fixed picture for each number', unlocks: 'pegs', body: `
<p>A peg is a fixed picture for a number. Each peg word is spelled by the sound code, so you can always rebuild it if it slips.</p>
{pegs:1-10}
<p>These are your own peg words, loaded from your list. See each one as a single clear object, and use the same picture every time.</p>
<p>Practise until the number gives you the word without thinking, and the word gives you the number. The flashcards bring back the ones you miss more often.</p>` },
    { id: 'peglist', stage: 'Numbers into pictures', title: 'Hang anything on a peg', sub: 'Recall item 7 without counting through', unlocks: 'peglist', body: `
<p>With pegs you remember a list by position. Link item 1 to peg 1, item 2 to peg 2, and so on. There is no chain between the items.</p>
<div class="ex">Item 7 is <b>umbrella</b>. Your peg for 7 is <b>{peg:7}</b>. Put the two in one impossible picture, using the same four tricks as before.</div>
<p>Now someone asks for number 7. You see {peg:7}, and the picture gives you the umbrella. Or they say "umbrella", you see the peg, and you know it was 7.</p>
<p>Pegs are reusable. A new list paints over the old pictures, and yesterday's list fades by itself.</p>` },
    { id: 'grow', stage: 'Numbers into pictures', title: 'Growing to 100', sub: 'Ten more pegs at a time', body: `
<p>Ten pegs cover ten things. A hundred pegs cover almost anything: long numbers, dates, a full deck of cards.</p>
<p>You do not learn 100 words cold. Each one is spelled by the code. 32 has to be m + n, and yours is "{peg:32}". If a word slips, rebuild it from the sounds.</p>
<p>From now on the flashcards add ten more pegs each time you know most of the current set. Speed matters more than volume: aim to see the picture inside two seconds.</p>
<div class="tip">Already know more of them? Set your range on the Pegs tab and the flashcards will start from there.</div>` },
    { id: 'substitute', stage: 'Words and people', title: 'Words that mean nothing yet', sub: 'Sound-alike pictures for new vocabulary', unlocks: 'vocab', body: `
<p>Some things give you nothing to picture: a foreign word, a technical term, a name. Fix that by swapping the sound for something you can see.</p>
<div class="ex">The isiZulu word <b>inja</b> means dog. It sounds like "ninja". Picture a dog in a black mask, flipping over your garden wall.</div>
<p>The sound-alike does not need to be exact. It only has to remind you of the sound; your natural memory fills in the rest.</p>
<p>Two steps every time: turn the sound into a picture, then link that picture to the meaning.</p>
<div class="tip">You can switch the practice language between Spanish and isiZulu on the Pegs tab.</div>` },
    { id: 'names', stage: 'Words and people', title: 'Names and faces', sub: 'One feature, one picture', unlocks: 'names', body: `
<p><b>Hear it.</b> Most forgotten names were never heard properly. Say it back straight away: "Good to meet you, Naledi."</p>
<p><b>Turn the name into a picture.</b> Some already are one, like Rose. For the rest use a sound-alike: Botha becomes a boat, Pillay a pillow, Venter a vent.</p>
<p><b>Pick one feature of the face.</b> Thick eyebrows, a beard, glasses, big ears, a wide smile. Whatever you noticed first is the right choice.</p>
<p><b>Link the picture to the feature.</b> A boat sailing along a pair of thick eyebrows.</p>
<p>Next time the feature catches your eye first, it hands you the picture, and the picture gives you the name.</p>` },
    { id: 'numbers', stage: 'Big feats', title: 'Long numbers', sub: 'Pairs become pegs, pegs become a chain', unlocks: 'numbers', body: `
<p>A long number is a short list of pegs. Cut it into pairs, turn each pair into its peg, then link the pegs.</p>
<div class="ex"><b>92 85 41 67</b> becomes {peg:92}, {peg:85}, {peg:41}, {peg:67}. Link them like any list: {peg:92} to {peg:85}, {peg:85} to {peg:41}, {peg:41} to {peg:67}.</div>
<p>Eight digits are four pictures in a chain. Twenty digits are ten pictures.</p>
<p>A pair that starts with 0 uses an s-word: 07 is s + k, "sock". You will find those under 00 to 09 on the Pegs tab.</p>
<div class="tip">Until you know all 100 pegs, leave "Show peg words" on while you memorise.</div>` },
    { id: 'cards', stage: 'Big feats', title: 'A deck of cards', sub: 'Every card gets a word', unlocks: 'cards', body: `
<p>Each card gets a word. It starts with the suit letter (C, H, S or D) and ends with the sound for its number. The seven of hearts is h + k, "hook". The three of clubs is c + m, "comb".</p>
<p>The ace counts as 1 and the ten as 0. Court cards have fixed pictures of their own. The full list is on the Pegs tab, and you can swap in your own words.</p>
<p>To hold a run of cards, link the card words like any list.</p>
<div class="tip">To spot missing cards, spoil each card's picture as it is called: snap it, burn it, soak it. Afterwards run through the card words. The ones still whole were never called.</div>` },
    { id: 'everyday', stage: 'Daily life', title: 'Using it every day', sub: 'Errands, appointments, talks, keys', body: `
<ul><li><b>Errands.</b> Link them, and start the chain at your front door.</li><li><b>Appointments.</b> Peg the hour to the event. Dentist at 3: your peg for 3, {peg:3}, and the dentist in one picture.</li><li><b>Talks.</b> One key word per idea, then link the key words. You speak from the chain, not from notes.</li><li><b>Keys, glasses, phone.</b> At the moment you put the thing down, picture it doing something silly with that spot.</li><li><b>PINs and phone numbers.</b> Pegs in a chain, with the first peg linked to the person.</li></ul>
<p>From here the course is practice. Keep the daily ten minutes going and raise the levels as they open up.</p>` },
  ];

  return { pegs, zeroPegs, code, cardWords, ranks, words, firstNames, lastNames, vocab, lessons };
})();
