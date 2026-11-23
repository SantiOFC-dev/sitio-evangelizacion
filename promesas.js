const PROMESAS = [
  {
    id: 1,
    cita: 'Filipenses 4:6-7',
    tema: 'ansiedad',
    texto: 'Por nada estéis afanosos, sino sean conocidas vuestras peticiones delante de Dios en toda oración y ruego, con acción de gracias. Y la paz de Dios, que sobrepasa todo entendimiento, guardará vuestros corazones.'
  },
  {
    id: 2,
    cita: 'Isaías 41:10',
    tema: 'fortaleza',
    texto: 'No temas, porque yo estoy contigo; no desmayes, porque yo soy tu Dios que te esfuerzo; siempre te ayudaré, siempre te sustentaré con la diestra de mi justicia.'
  },
  {
    id: 3,
    cita: 'Jeremías 29:11',
    tema: 'esperanza',
    texto: 'Porque yo sé los pensamientos que tengo acerca de vosotros, dice Jehová, pensamientos de paz, y no de mal, para daros el fin que esperáis.'
  },
  {
    id: 4,
    cita: 'Salmos 23:1-3',
    tema: 'paz',
    texto: 'Jehová es mi pastor; nada me faltará. En lugares de delicados pastos me hará descansar; junto a aguas de reposo me pastoreará. Confortará mi alma.'
  },
  {
    id: 5,
    cita: 'Josué 1:9',
    tema: 'fortaleza',
    texto: 'Mira que te mando que te esfuerces y seas valiente; no temas ni desmayes, porque Jehová tu Dios estará contigo en dondequiera que vayas.'
  },
  {
    id: 6,
    cita: 'Mateo 11:28',
    tema: 'paz',
    texto: 'Venid a mí todos los que estáis trabajados y cargados, y yo os haré descansar.'
  },
  {
    id: 7,
    cita: 'Salmos 121:1-2',
    tema: 'familia',
    texto: 'Alzaré mis ojos a los montes; ¿de dónde vendrá mi socorro? Mi socorro viene de Jehová, que hizo los cielos y la tierra.'
  },
  {
    id: 8,
    cita: 'Romanos 8:28',
    tema: 'esperanza',
    texto: 'Y sabemos que a los que aman a Dios, todas las cosas les ayudan a bien, esto es, a los que conforme a su propósito son llamados.'
  },
  {
    id: 9,
    cita: '1 Pedro 5:7',
    tema: 'ansiedad',
    texto: 'Echando toda vuestra ansiedad sobre él, porque él tiene cuidado de vosotros.'
  },
  {
    id: 10,
    cita: 'Proverbios 3:5-6',
    tema: 'provision',
    texto: 'Fíate de Jehová de todo tu corazón, y no te apoyes en tu propia prudencia. Reconócelo en todos tus caminos, y él enderezará tus veredas.'
  }
];

function getDailyPromise(date = new Date()) {
  const start = new Date(date.getFullYear(), 0, 0);
  const diff = date - start;
  const dayOfYear = Math.floor(diff / 86400000);
  const index = Math.abs(dayOfYear) % PROMESAS.length;
  return {
    fecha: date.toISOString().slice(0, 10),
    ...PROMESAS[index]
  };
}

function searchPromises(query = '') {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return PROMESAS;
  return PROMESAS.filter(
    (p) =>
      p.cita.toLowerCase().includes(q) ||
      p.tema.toLowerCase().includes(q) ||
      p.texto.toLowerCase().includes(q)
  );
}

module.exports = {
  PROMESAS,
  getDailyPromise,
  searchPromises
};
