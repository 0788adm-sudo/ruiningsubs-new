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

function pickDiceModeRoll(modeId, face) {
  var mode = getDiceMode(modeId);
  var n = Math.max(1, Math.min(20, Math.floor(Number(face) || 0)));
  if (!n) n = 1 + Math.floor(Math.random() * 20);
  var task = null;
  for (var i = 0; i < mode.tasks.length; i++) {
    if (Number(mode.tasks[i].n) === n) { task = mode.tasks[i]; break; }
  }
  if (!task) task = mode.tasks[n - 1] || mode.tasks[0];
  return {
    mode: mode.id,
    mode_label: mode.label,
    face: n,
    face_idx: n,
    text: task.text,
    proof: task.proof || 'photo',
    publish: task.publish || 'upload',
    say: task.say || '',
    task: task.text,
    wear: mode.label,
    pose: 'Face ' + n,
    proof_text: task.text
  };
}

function buildDiceTaskCaption(roll) {
  roll = roll || {};
  var lines = [
    'MODE: ' + String(roll.mode_label || roll.mode || ''),
    'FACE: ' + String(roll.face || ''),
    'TASK: ' + String(roll.text || roll.task || '')
  ];
  if (roll.say) lines.push('SAY: ' + String(roll.say));
  lines.push('PROOF: ' + String(roll.proof || 'photo').toUpperCase());
  if (roll.publish === 'twitter') lines.push('PUBLISH: Twitter/X + Wall');
  else lines.push('PUBLISH: Wall / Feed');
  return lines.join('\n');
}

  return {
    DICE_MODES: DICE_MODES,
    getDiceMode: getDiceMode,
    pickDiceModeRoll: pickDiceModeRoll,
    buildDiceTaskCaption: buildDiceTaskCaption,
    DICE_FREE_USES: 5,
    DICE_DAILY_TASK_GOAL: 5,
    DICE_DAILY_WINDOW_MS: 12 * 60 * 60 * 1000,
    DICE_DAILY_COINS: 10
  };
});
