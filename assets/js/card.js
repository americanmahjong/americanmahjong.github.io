// The House Card: original practice hands written for this site. Not the National Mah Jongg League card.
// a b c = three different suits. p q r s t = consecutive numbers. D + suit = that suit's dragon. 0 = soap.
export const CARD = [
  { name: '2027', blurb: 'Soap is used as the zero.', hands: [
    { p: 'FFFF 2a 0 2a 7a 222b 777b', v: 25 },
    { p: '222a 000 2222b 7777b', v: 25 },
    { p: 'FF 2a 0 2a 7a 2222b 7777c', v: 30 },
    { p: 'FF NN 2a 0 2a 7a 2b 0 2b 7b SS', v: 50, c: 1 } ] },
  { name: 'Evens', blurb: '2, 4, 6 and 8 only.', hands: [
    { p: '22a 444a 66a 888a DDDDa', v: 25 },
    { p: 'FFF 2222a 444b 6666c', v: 25 },
    { p: '2222a 4444b 6666c 88a', v: 30 },
    { p: 'FF 4444a 8888a DDDDb', v: 25 },
    { p: 'EE 22a 444a 666a 88a WW', v: 30, c: 1 } ] },
  { name: 'Odds', blurb: '1, 3, 5, 7 and 9 only.', hands: [
    { p: '11a 333a 55a 777a 9999a', v: 25 },
    { p: 'FFF 1111a 555b 9999c', v: 25 },
    { p: '111a 3333a 333b 5555b', v: 25 },
    { p: 'FFFF 11a 99a 333b 777b', v: 30 },
    { p: '55a 777a 9999a 777b DDb', v: 35, c: 1 } ] },
  { name: 'Like numbers', blurb: 'One number, any from 1 to 9.', hands: [
    { p: 'FF ppppa ppppb ppppc', v: 25, n: 'Same number in all three suits' },
    { p: 'ppppa ppppb pppc DDDa', v: 25, n: 'Dragon matches the first suit' },
    { p: 'FFFFF ppppa ppb pppc', v: 35, n: 'Same number in all three suits' } ] },
  { name: 'Consecutive runs', blurb: 'Any numbers in a row.', hands: [
    { p: 'ppa qqqa rrrra sssa tta', v: 25, n: 'Any five in a row, one suit' },
    { p: 'pppa qqqqa rrrb ssssb', v: 25, n: 'Any four in a row, two suits' },
    { p: 'FF ppppa qqqqb rrrrc', v: 25, n: 'Any three in a row, three suits' },
    { p: 'FFF pppa qqqqa DDDDb', v: 25, n: 'Any two in a row, other dragon' },
    { p: 'pppa qqqa ppppb qqqqb', v: 25, n: 'Same two numbers in two suits' },
    { p: 'ppppa qqb rrrrc DDDDb', v: 30, n: 'Any three in a row, dragon matches the pair' },
    { p: 'FFFF ppa qqa rra ssssb', v: 35, c: 1, n: 'Any four in a row, two suits' } ] },
  { name: 'Threes', blurb: '3, 6 and 9 only.', hands: [
    { p: '333a 6666a 666b 9999b', v: 25 },
    { p: 'FF 3333a 6666b 9999c', v: 25 },
    { p: '33a 66a 999a 333b 6666c', v: 30 },
    { p: 'FFFF 3333a DDb 9999a', v: 25 } ] },
  { name: 'Winds and dragons', blurb: 'Honors, sometimes with one number.', hands: [
    { p: 'NNNN EEE WWW SSSS', v: 25 },
    { p: 'FF DDDDa DDDDb DDDDc', v: 30 },
    { p: 'NNN SSS ppppa DDDDa', v: 25, n: 'Any number with its own dragon' },
    { p: 'EEEE WWWW FF DDa DDb', v: 30 },
    { p: 'NN EE WWW SSS DDDDa', v: 30, n: 'Any dragon' },
    { p: 'FFFF N E W S DDDa DDDb', v: 30, n: 'Any two dragons' } ] },
  { name: 'Quints', blurb: 'Five of a kind always needs a joker.', hands: [
    { p: 'pppppa qqqqa rrrrra', v: 45, n: 'Any three in a row, one suit' },
    { p: 'FF pppppa DDb pppppc', v: 45, n: 'Same number, dragon from the third suit' },
    { p: 'NNNNN DDDDa pppppa', v: 40, n: 'Any number with its own dragon' },
    { p: 'FFFF pppppa qqqqqb', v: 45, n: 'Any two in a row, two suits' } ] },
  { name: 'Singles and pairs', blurb: 'No jokers can be used here.', singles: true, hands: [
    { p: 'FF NN EE WW SS DDa DDb', v: 50, c: 1, n: 'Any two dragons' },
    { p: 'ppa qqa rra ssa tta DDa DDb', v: 50, c: 1, n: 'Any five in a row' },
    { p: 'FF ppa qqa ppb qqb ppc qqc', v: 50, c: 1, n: 'Same two in a row in every suit' },
    { p: '11a 33a 55a 77a 99a 55b 55c', v: 50, c: 1 },
    { p: '2a 4a 6a 8a 2b 4b 6b 8b 2c 4c 6c 8c FF', v: 60, c: 1 } ] },
];
