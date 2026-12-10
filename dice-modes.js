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
    label: 'Modo Básico',
    labelEn: 'Basic',
    color: '#f5c518',
    tasks: [
      { n: 1, text: 'A cuatro patas con un cepillo de dientes en el culo. Di en voz alta “soy el perro de ruinexpose.com”.', proof: 'video', publish: 'twitter', say: 'soy el perro de ruinexpose.com' },
      { n: 2, text: 'Bebe un vaso de tu propia piss. Di “me gusta beber mi piss”.', proof: 'video', publish: 'upload', say: 'me gusta beber mi piss' },
      { n: 3, text: 'Lame tus calcetines usados 40 segundos mientras dices “soy un sucio”.', proof: 'video', publish: 'upload', say: 'soy un sucio' },
      { n: 4, text: 'De rodillas con la cara en el suelo y el culo arriba durante 1 minuto. Di “mírame el culo”.', proof: 'video', publish: 'upload', say: 'mírame el culo' },
      { n: 5, text: 'Escribe “perro de ruinexpose” en la frente y selfie.', proof: 'photo', publish: 'twitter', say: '' },
      { n: 6, text: 'Métete el dedo en el culo y luego chúpate el dedo. Di “me gusta mi propio culo”.', proof: 'video', publish: 'upload', say: 'me gusta mi propio culo' },
      { n: 7, text: 'A cuatro patas lamiendo el suelo del baño 30 segundos. Di “soy un perro”.', proof: 'video', publish: 'upload', say: 'soy un perro' },
      { n: 8, text: 'Oler y lamer tus pies 30 segundos. Di “me encantan mis pies sucios”.', proof: 'video', publish: 'upload', say: 'me encantan mis pies sucios' },
      { n: 9, text: 'Sentado con las piernas bien abiertas y la lengua fuera. Di “mírame”.', proof: 'photo', publish: 'twitter', say: 'mírame' },
      { n: 10, text: 'Calcetín en la cabeza + a cuatro patas. Di “soy un perro”.', proof: 'video', publish: 'upload', say: 'soy un perro' },
      { n: 11, text: 'Escribe “esclavito de ruinexpose” en el pecho y foto.', proof: 'photo', publish: 'twitter', say: '' },
      { n: 12, text: 'De rodillas oliendo el asiento del inodoro 30 segundos. Di “me gusta oler el baño”.', proof: 'video', publish: 'upload', say: 'me gusta oler el baño' },
      { n: 13, text: 'A cuatro patas con un objeto de casa en el culo. Di “tengo algo en el culo”.', proof: 'photo', publish: 'upload', say: 'tengo algo en el culo' },
      { n: 14, text: 'Selfie muy cerca con la boca abierta y la lengua fuera. Di “soy una puta”.', proof: 'photo', publish: 'upload', say: 'soy una puta' },
      { n: 15, text: 'Lame el suelo de la cocina 20 segundos. Di “soy un perro sucio”.', proof: 'video', publish: 'upload', say: 'soy un perro sucio' },
      { n: 16, text: 'De rodillas con las manos atrás y la lengua fuera durante 40 segundos.', proof: 'video', publish: 'upload', say: '' },
      { n: 17, text: 'Escribe “marica de ruinexpose” en el cuerpo y foto.', proof: 'photo', publish: 'twitter', say: '' },
      { n: 18, text: 'A cuatro patas moviéndote como perro 45 segundos. Di “guau guau soy el perro de ruinexpose”.', proof: 'video', publish: 'upload', say: 'guau guau soy el perro de ruinexpose' },
      { n: 19, text: 'Oler y lamer tus zapatos 30 segundos. Di “me gustan mis zapatos sucios”.', proof: 'video', publish: 'upload', say: 'me gustan mis zapatos sucios' },
      { n: 20, text: 'De rodillas con la cara pegada al suelo. Di “soy un perro”. Publica en Twitter mencionando ruinexpose.com', proof: 'photo', publish: 'twitter', say: 'soy un perro' }
    ]
  },
  {
    id: 'sissy',
    label: 'Modo Sissy',
    labelEn: 'Sissy',
    color: '#e879f9',
    tasks: [
      { n: 1, text: 'Solo tacones + a cuatro patas. Di “soy una sissy de ruinexpose”.', proof: 'video', publish: 'twitter', say: 'soy una sissy de ruinexpose' },
      { n: 2, text: 'Peluca + maquillaje + arrodillado. Di “soy una puta sissy”.', proof: 'photo', publish: 'upload', say: 'soy una puta sissy' },
      { n: 3, text: 'Panties + a cuatro patas con culo arriba. Di “mírame el culo de sissy”.', proof: 'video', publish: 'upload', say: 'mírame el culo de sissy' },
      { n: 4, text: 'Maquillaje completo + selfie en el espejo. Di “soy una sissy”.', proof: 'photo', publish: 'twitter', say: 'soy una sissy' },
      { n: 5, text: 'Medias + de rodillas. Di “soy una sissy sucia”.', proof: 'photo', publish: 'upload', say: 'soy una sissy sucia' },
      { n: 6, text: 'Peluca + lamiendo el asiento del inodoro. Di “me gusta lamer el baño”.', proof: 'video', publish: 'upload', say: 'me gusta lamer el baño' },
      { n: 7, text: 'Maquillaje + escribe “sissy slut” en el cuerpo. Di “soy una sissy slut de ruinexpose”.', proof: 'photo', publish: 'twitter', say: 'soy una sissy slut de ruinexpose' },
      { n: 8, text: 'Tacones + de rodillas con la lengua fuera. Di “soy tu sissy”.', proof: 'video', publish: 'upload', say: 'soy tu sissy' },
      { n: 9, text: 'Panties + a cuatro patas. Di “tengo el culo arriba como una sissy”.', proof: 'photo', publish: 'upload', say: 'tengo el culo arriba como una sissy' },
      { n: 10, text: 'Peluca + maquillaje + selfie con la boca abierta. Di “soy una puta”.', proof: 'photo', publish: 'twitter', say: 'soy una puta' },
      { n: 11, text: 'Falda corta + a cuatro patas. Di “soy una sissy”.', proof: 'video', publish: 'upload', say: 'soy una sissy' },
      { n: 12, text: 'Maquillaje + lamer el suelo. Di “las sissy lamen el suelo”.', proof: 'video', publish: 'upload', say: 'las sissy lamen el suelo' },
      { n: 13, text: 'Tacones + medias + de rodillas. Di “mírame”.', proof: 'photo', publish: 'upload', say: 'mírame' },
      { n: 14, text: 'Peluca + a cuatro patas con algo en el culo. Di “tengo algo en el culo”.', proof: 'photo', publish: 'upload', say: 'tengo algo en el culo' },
      { n: 15, text: 'Maquillaje + selfie de cuerpo completo. Di “soy una sissy de ruinexpose”.', proof: 'photo', publish: 'twitter', say: 'soy una sissy de ruinexpose' },
      { n: 16, text: 'Panties + a cuatro patas. Di “soy una sissy sucia”.', proof: 'video', publish: 'upload', say: 'soy una sissy sucia' },
      { n: 17, text: 'Escribe “sissy de ruinexpose” en el cuerpo y foto.', proof: 'photo', publish: 'twitter', say: '' },
      { n: 18, text: 'Ropa interior femenina + de rodillas con lengua fuera. Di “soy una puta sissy”.', proof: 'photo', publish: 'upload', say: 'soy una puta sissy' },
      { n: 19, text: 'Peluca + maquillaje + lamiendo calcetines. Di “me gustan los calcetines”.', proof: 'video', publish: 'upload', say: 'me gustan los calcetines' },
      { n: 20, text: 'Tacones + a cuatro patas moviéndote. Di “soy la sissy de ruinexpose”.', proof: 'video', publish: 'twitter', say: 'soy la sissy de ruinexpose' }
    ]
  },
  {
    id: 'exposure',
    label: 'Adicto a la Exposición',
    labelEn: 'Exposure addict',
    color: '#fb7185',
    tasks: [
      { n: 1, text: 'Selfie en el espejo con la lengua fuera. Di “soy una puta de ruinexpose”.', proof: 'photo', publish: 'twitter', say: 'soy una puta de ruinexpose' },
      { n: 2, text: 'Foto de cuerpo completo desnudo con la cara visible. Di “mírame entero”.', proof: 'photo', publish: 'upload', say: 'mírame entero' },
      { n: 3, text: 'Vídeo de 20 segundos caminando desnudo por la casa. Di “estoy desnudo en mi casa”.', proof: 'video', publish: 'twitter', say: 'estoy desnudo en mi casa' },
      { n: 4, text: 'Selfie cerca de la ventana con la lengua fuera. Di “quiero que me vean”.', proof: 'photo', publish: 'upload', say: 'quiero que me vean' },
      { n: 5, text: 'Foto sentado con las piernas bien abiertas y la cara visible. Di “mírame”.', proof: 'photo', publish: 'twitter', say: 'mírame' },
      { n: 6, text: 'Vídeo de 20 segundos a cuatro patas con la cara visible. Di “soy un perro”.', proof: 'video', publish: 'upload', say: 'soy un perro' },
      { n: 7, text: 'Selfie en el espejo con las manos atrás y la lengua fuera. Di “soy una puta”.', proof: 'photo', publish: 'upload', say: 'soy una puta' },
      { n: 8, text: 'Foto muy cerca de la cara con la boca abierta. Di “mírame la boca”.', proof: 'photo', publish: 'twitter', say: 'mírame la boca' },
      { n: 9, text: 'Vídeo de 15 segundos de rodillas con la cara visible. Di “estoy de rodillas”.', proof: 'video', publish: 'upload', say: 'estoy de rodillas' },
      { n: 10, text: 'Selfie con la camiseta levantada y la cara visible. Di “mírame”. Escribe ruinexpose.com.', proof: 'photo', publish: 'upload', say: 'mírame' },
      { n: 11, text: 'Foto de lado desnudo. Di “mírame de lado”.', proof: 'photo', publish: 'twitter', say: 'mírame de lado' },
      { n: 12, text: 'Vídeo a cuatro patas por la sala con la cara visible. Di “soy el perro de ruinexpose”.', proof: 'video', publish: 'upload', say: 'soy el perro de ruinexpose' },
      { n: 13, text: 'Selfie en el baño con el culo hacia el espejo. Di “mírame el culo”.', proof: 'photo', publish: 'upload', say: 'mírame el culo' },
      { n: 14, text: 'Foto de cuerpo completo con la lengua fuera. Di “soy una puta”.', proof: 'photo', publish: 'twitter', say: 'soy una puta' },
      { n: 15, text: 'Vídeo de 15 segundos de rodillas oliendo el suelo. Di “me gusta oler el suelo”.', proof: 'video', publish: 'upload', say: 'me gusta oler el suelo' },
      { n: 16, text: 'Selfie con la boca abierta muy cerca de la cámara. Di “mírame”.', proof: 'photo', publish: 'twitter', say: 'mírame' },
      { n: 17, text: 'Foto desnudo de rodillas con las manos atrás. Di “estoy de rodillas”.', proof: 'photo', publish: 'upload', say: 'estoy de rodillas' },
      { n: 18, text: 'Vídeo caminando hacia la cámara desnudo. Di “aquí voy”.', proof: 'video', publish: 'upload', say: 'aquí voy' },
      { n: 19, text: 'Selfie en el espejo con una mano en el culo. Di “mírame el culo”.', proof: 'photo', publish: 'twitter', say: 'mírame el culo' },
      { n: 20, text: 'Foto de cuerpo completo desnudo. Di “soy de ruinexpose.com”.', proof: 'photo', publish: 'twitter', say: 'soy de ruinexpose.com' }
    ]
  },
  {
    id: 'toilet',
    label: 'Modo Toilet',
    labelEn: 'Toilet',
    color: '#38bdf8',
    tasks: [
      { n: 1, text: 'Lame el asiento del inodoro mientras dices “me gusta lamer el baño de ruinexpose”.', proof: 'video', publish: 'twitter', say: 'me gusta lamer el baño de ruinexpose' },
      { n: 2, text: 'Bebe un vaso de tu piss. Di “me encanta mi piss”.', proof: 'video', publish: 'upload', say: 'me encanta mi piss' },
      { n: 3, text: 'Besa el asiento del inodoro mientras dices “me gusta besar el baño”.', proof: 'video', publish: 'twitter', say: 'me gusta besar el baño' },
      { n: 4, text: 'De rodillas con la cara pegada al asiento 40 segundos. Di “soy un perro de baño”.', proof: 'video', publish: 'upload', say: 'soy un perro de baño' },
      { n: 5, text: 'Lame el suelo del baño 30 segundos. Di “el suelo está rico”.', proof: 'video', publish: 'upload', say: 'el suelo está rico' },
      { n: 6, text: 'A cuatro patas oliendo el inodoro. Di “me gusta oler el baño”.', proof: 'video', publish: 'upload', say: 'me gusta oler el baño' },
      { n: 7, text: 'De rodillas con la lengua fuera frente al inodoro. Di “quiero lamerlo”.', proof: 'photo', publish: 'twitter', say: 'quiero lamerlo' },
      { n: 8, text: 'Lame el asiento a cuatro patas. Di “soy el perro del baño”.', proof: 'video', publish: 'upload', say: 'soy el perro del baño' },
      { n: 9, text: 'Mete la cara dentro del inodoro y di “me gusta”.', proof: 'photo', publish: 'upload', say: 'me gusta' },
      { n: 10, text: 'Oler el inodoro y selfie con la lengua fuera. Di “huele rico”.', proof: 'photo', publish: 'twitter', say: 'huele rico' },
      { n: 11, text: 'De rodillas lamiendo el suelo del baño. Di “soy un sucio”.', proof: 'video', publish: 'upload', say: 'soy un sucio' },
      { n: 12, text: 'A cuatro patas con la cara cerca del inodoro. Di “mírame”.', proof: 'photo', publish: 'upload', say: 'mírame' },
      { n: 13, text: 'Lame el asiento 30 segundos seguidos. Di “me encanta”.', proof: 'video', publish: 'twitter', say: 'me encanta' },
      { n: 14, text: 'Selfie con la cara muy cerca del inodoro y la lengua fuera. Di “quiero lamerlo”.', proof: 'photo', publish: 'upload', say: 'quiero lamerlo' },
      { n: 15, text: 'De rodillas con las manos atrás frente al inodoro. Di “soy un perro”.', proof: 'photo', publish: 'upload', say: 'soy un perro' },
      { n: 16, text: 'Lame el borde del inodoro. Di “está rico”.', proof: 'video', publish: 'upload', say: 'está rico' },
      { n: 17, text: 'A cuatro patas con la cara en el suelo del baño. Di “soy el perro de ruinexpose”.', proof: 'video', publish: 'twitter', say: 'soy el perro de ruinexpose' },
      { n: 18, text: 'Oler el inodoro y escribe “toilet slut” en el cuerpo.', proof: 'photo', publish: 'upload', say: '' },
      { n: 19, text: 'De rodillas lamiendo el asiento con los ojos cerrados. Di “me gusta”.', proof: 'video', publish: 'upload', say: 'me gusta' },
      { n: 20, text: 'Foto de cerca de tu lengua tocando el asiento. Di “mírame lamer”. Publica en Twitter mencionando ruinexpose.com', proof: 'photo', publish: 'twitter', say: 'mírame lamer' }
    ]
  },
  {
    id: 'diaper',
    label: 'Modo Pañales',
    labelEn: 'Diaper',
    color: '#a3e635',
    tasks: [
      { n: 1, text: 'Pañal + a cuatro patas. Di “soy un bebé de ruinexpose”.', proof: 'video', publish: 'twitter', say: 'soy un bebé de ruinexpose' },
      { n: 2, text: 'De rodillas con pañal y la lengua fuera. Di “soy un bebé sucio”.', proof: 'photo', publish: 'upload', say: 'soy un bebé sucio' },
      { n: 3, text: 'Selfie en el espejo solo con pañal. Di “mírame”.', proof: 'photo', publish: 'twitter', say: 'mírame' },
      { n: 4, text: 'A cuatro patas con pañal y algo en el culo. Di “tengo algo en el culo”.', proof: 'photo', publish: 'upload', say: 'tengo algo en el culo' },
      { n: 5, text: 'De rodillas oliendo el pañal. Di “me gusta oler mi pañal”.', proof: 'video', publish: 'upload', say: 'me gusta oler mi pañal' },
      { n: 6, text: 'Escribe “bebé de ruinexpose” en el cuerpo y foto con pañal.', proof: 'photo', publish: 'twitter', say: '' },
      { n: 7, text: 'A cuatro patas moviéndote con el pañal. Di “soy un bebé”.', proof: 'video', publish: 'upload', say: 'soy un bebé' },
      { n: 8, text: 'De rodillas con el pañal y las manos atrás. Di “mírame”.', proof: 'photo', publish: 'upload', say: 'mírame' },
      { n: 9, text: 'Selfie con el pañal y la lengua fuera. Di “soy un bebé puta”.', proof: 'photo', publish: 'twitter', say: 'soy un bebé puta' },
      { n: 10, text: 'A cuatro patas lamiendo el suelo con pañal. Di “los bebés lamen el suelo”.', proof: 'video', publish: 'upload', say: 'los bebés lamen el suelo' },
      { n: 11, text: 'De rodillas oliendo tus pies con pañal. Di “me gustan mis pies”.', proof: 'photo', publish: 'upload', say: 'me gustan mis pies' },
      { n: 12, text: 'Foto de cuerpo completo solo con pañal. Di “soy el bebé de ruinexpose”.', proof: 'photo', publish: 'twitter', say: 'soy el bebé de ruinexpose' },
      { n: 13, text: 'A cuatro patas con la cara en el suelo y pañal. Di “soy un bebé”.', proof: 'photo', publish: 'upload', say: 'soy un bebé' },
      { n: 14, text: 'De rodillas con el pañal y la boca abierta. Di “mírame”.', proof: 'photo', publish: 'upload', say: 'mírame' },
      { n: 15, text: 'Vídeo a cuatro patas con pañal. Di “guau soy un bebé”.', proof: 'video', publish: 'upload', say: 'guau soy un bebé' },
      { n: 16, text: 'Selfie en el baño solo con pañal. Di “estoy en el baño con pañal”.', proof: 'photo', publish: 'twitter', say: 'estoy en el baño con pañal' },
      { n: 17, text: 'De rodillas lamiendo el suelo con pañal. Di “me gusta”.', proof: 'video', publish: 'upload', say: 'me gusta' },
      { n: 18, text: 'Escribe “pañal slut” en la frente y selfie.', proof: 'photo', publish: 'twitter', say: '' },
      { n: 19, text: 'A cuatro patas con pañal y calcetines. Di “soy un bebé”.', proof: 'photo', publish: 'upload', say: 'soy un bebé' },
      { n: 20, text: 'De rodillas con el pañal y la cara pegada al suelo. Di “soy el bebé de ruinexpose”.', proof: 'photo', publish: 'twitter', say: 'soy el bebé de ruinexpose' }
    ]
  },
  {
    id: 'cuckold',
    label: 'Modo Cornudo',
    labelEn: 'Cuckold',
    color: '#f97316',
    tasks: [
      { n: 1, text: 'De rodillas con la lengua fuera. Di “soy un cornudo de ruinexpose”.', proof: 'video', publish: 'twitter', say: 'soy un cornudo de ruinexpose' },
      { n: 2, text: 'Escribe “cornudo” en el cuerpo y selfie. Di “me gusta que me pongan los cuernos”.', proof: 'photo', publish: 'upload', say: 'me gusta que me pongan los cuernos' },
      { n: 3, text: 'A cuatro patas diciendo “mi mujer me pone los cuernos y me gusta”.', proof: 'video', publish: 'twitter', say: 'mi mujer me pone los cuernos y me gusta' },
      { n: 4, text: 'De rodillas oliendo el suelo y diciendo “soy un cornudo sucio”.', proof: 'video', publish: 'upload', say: 'soy un cornudo sucio' },
      { n: 5, text: 'Selfie con “cornudo de ruinexpose” escrito en la frente.', proof: 'photo', publish: 'twitter', say: '' },
      { n: 6, text: 'De rodillas con las manos atrás y la cara en el suelo. Di “soy un cornudo”.', proof: 'photo', publish: 'upload', say: 'soy un cornudo' },
      { n: 7, text: 'Vídeo de rodillas diciendo “me encanta que me pongan los cuernos”.', proof: 'video', publish: 'twitter', say: 'me encanta que me pongan los cuernos' },
      { n: 8, text: 'A cuatro patas con la cara en el suelo. Di “mírame, soy cornudo”.', proof: 'photo', publish: 'upload', say: 'mírame, soy cornudo' },
      { n: 9, text: 'Escribe “cornudo feliz” en el pecho y foto. Di “soy feliz siendo cornudo”.', proof: 'photo', publish: 'upload', say: 'soy feliz siendo cornudo' },
      { n: 10, text: 'De rodillas lamiendo el suelo mientras dices “soy un cornudo”.', proof: 'video', publish: 'upload', say: 'soy un cornudo' },
      { n: 11, text: 'Selfie en el espejo con la boca abierta. Di “soy un cornudo de ruinexpose”.', proof: 'photo', publish: 'twitter', say: 'soy un cornudo de ruinexpose' },
      { n: 12, text: 'De rodillas con la cara pegada al suelo 40 segundos. Di “me gusta ser cornudo”.', proof: 'video', publish: 'upload', say: 'me gusta ser cornudo' },
      { n: 13, text: 'Escribe “soy un cornudo” en el cuerpo y foto.', proof: 'photo', publish: 'twitter', say: '' },
      { n: 14, text: 'A cuatro patas diciendo “quiero que me pongan los cuernos”.', proof: 'video', publish: 'upload', say: 'quiero que me pongan los cuernos' },
      { n: 15, text: 'De rodillas con las piernas abiertas y la lengua fuera. Di “mírame, soy cornudo”.', proof: 'photo', publish: 'upload', say: 'mírame, soy cornudo' },
      { n: 16, text: 'Vídeo de 20 segundos diciendo “me gusta que mi mujer me ponga los cuernos”.', proof: 'video', publish: 'twitter', say: 'me gusta que mi mujer me ponga los cuernos' },
      { n: 17, text: 'Selfie con “cornudo” escrito en la frente. Di “soy cornudo”.', proof: 'photo', publish: 'upload', say: 'soy cornudo' },
      { n: 18, text: 'De rodillas oliendo calcetines y diciendo “soy un cornudo sucio”.', proof: 'video', publish: 'upload', say: 'soy un cornudo sucio' },
      { n: 19, text: 'A cuatro patas con la cara en el suelo. Di “soy el cornudo de ruinexpose”.', proof: 'photo', publish: 'twitter', say: 'soy el cornudo de ruinexpose' },
      { n: 20, text: 'Foto de cuerpo completo con “cornudo de ruinexpose.com” escrito. Publica en Twitter.', proof: 'photo', publish: 'twitter', say: '' }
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

/** Detect polluted dice rows that opened confession / wrong modality forms. */
function isDiceCatalogEvidenceTask(task) {
  if (!task || typeof task !== 'object') return false;
  if (String(task.gameId || task.game || '') !== 'dice') return false;
  if (task.rewardKind === 'pin_new_publication' || task.autoPin) return false;
  var mode = String(task.mode_id || task.diceMode || task.mode || '');
  var face = Number(task.diceFace || task.face || 0) || 0;
  var catalog = String(task.catalog_task_id || task.task_id || '');
  if (mode && face >= 1 && face <= 20) return true;
  if (/^dice_[a-z]+_\d{1,2}$/i.test(catalog)) return true;
  var pt = String(task.proof_type || '').toLowerCase();
  if (pt === 'photo' || pt === 'video' || pt === 'wall_post' || pt === 'private_proof') {
    if (task.wear || task.pose || task.proof) return true;
  }
  return false;
}

function sanitizeDiceTaskRecord(task) {
  if (!isDiceCatalogEvidenceTask(task)) return { task: task, changed: false, issues: [] };
  var issues = [];
  var modeId = String(task.mode_id || task.diceMode || task.mode || 'basic');
  var face = Math.max(1, Math.min(20, Number(task.diceFace || task.face || 0) || 1));
  // Always rebuild proof/destination from the catalog face — never trust polluted opts.
  var schema = buildDiceTaskSchema({ mode: modeId, face: face, text: task.proof || task.text }, {
    title: task.title,
    desc: task.desc,
    status: task.status,
    created_at: task.created_at || task.createdAt,
    completed_at: task.completed_at || task.completedAt
  });
  var next = Object.assign({}, task);
  if (String(next.challengeId || '') === 'confess_something' || String(next.taskKind || '') === 'confess' || next.confession === true || String(next.proof_type || '') === 'confession') {
    issues.push('confession_pollution');
  }
  if (String(next.challengeId || '') === 'comment_on_3_random_posts' || String(next.taskKind || '') === 'comment_posts') {
    issues.push('comment_pollution');
  }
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
