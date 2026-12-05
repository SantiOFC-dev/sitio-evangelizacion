const VERSICULOS = [
  {
    tema: 'Paz',
    cita: 'Filipenses 4:6-7',
    texto: 'Por nada estéis afanosos, sino sean conocidas vuestras peticiones delante de Dios en toda oración y ruego, con acción de gracias. Y la paz de Dios, que sobrepasa todo entendimiento, guardará vuestros corazones y vuestros pensamientos en Cristo Jesús.'
  },
  {
    tema: 'Fortaleza',
    cita: 'Isaías 41:10',
    texto: 'No temas, porque yo estoy contigo; no desmayes, porque yo soy tu Dios que te esfuerzo; siempre te ayudaré, siempre te sustentaré con la diestra de mi justicia.'
  },
  {
    tema: 'Amor de Dios',
    cita: 'Jeremías 31:3',
    texto: 'Con amor eterno te he amado; por tanto, te prolongué mi misericordia.'
  },
  {
    tema: 'Descanso',
    cita: 'Mateo 11:28',
    texto: 'Venid a mí todos los que estáis trabajados y cargados, y yo os haré descansar.'
  },
  {
    tema: 'Esperanza',
    cita: 'Jeremías 29:11',
    texto: 'Porque yo sé los pensamientos que tengo acerca de vosotros, dice Jehová, pensamientos de paz, y no de mal, para daros el fin que esperáis.'
  },
  {
    tema: 'Perdón',
    cita: '1 Juan 1:9',
    texto: 'Si confesamos nuestros pecados, él es fiel y justo para perdonar nuestros pecados, y limpiarnos de toda maldad.'
  },
  {
    tema: 'Dirección',
    cita: 'Proverbios 3:5-6',
    texto: 'Fíate de Jehová de todo tu corazón, y no te apoyes en tu propia prudencia. Reconócelo en todos tus caminos, y él enderezará tus veredas.'
  },
  {
    tema: 'Protección',
    cita: 'Salmos 91:1-2',
    texto: 'El que habita al abrigo del Altísimo morará bajo la sombra del Omnipotente. Diré yo a Jehová: Esperanza mía, y castillo mío; mi Dios, en quien confiaré.'
  },
  {
    tema: 'Consuelo',
    cita: 'Salmos 34:18',
    texto: 'Cercano está Jehová a los quebrantados de corazón; y salva a los contritos de espíritu.'
  },
  {
    tema: 'Familia',
    cita: 'Josué 24:15',
    texto: 'Pero yo y mi casa serviremos a Jehová.'
  },
  {
    tema: 'Fe',
    cita: 'Hebreos 11:1',
    texto: 'Es, pues, la fe la certeza de lo que se espera, la convicción de lo que no se ve.'
  },
  {
    tema: 'Gozo',
    cita: 'Nehemías 8:10',
    texto: 'No os entristezcáis, porque el gozo de Jehová es vuestra fuerza.'
  },
  {
    tema: 'Propósito',
    cita: 'Romanos 8:28',
    texto: 'Y sabemos que a los que aman a Dios, todas las cosas les ayudan a bien, esto es, a los que conforme a su propósito son llamados.'
  },
  {
    tema: 'Gratitud',
    cita: '1 Tesalonicenses 5:18',
    texto: 'Dad gracias en todo, porque esta es la voluntad de Dios para con vosotros en Cristo Jesús.'
  }
];

const BOT_COMMANDS = [
  { command: 'start', description: 'Menú principal' },
  { command: 'botiquin', description: 'Botiquín para el Alma (Promesas)' },
  { command: 'biblia', description: 'Leer y escuchar la Biblia online' },
  { command: 'alabanza', description: 'Escuchar música cristiana' },
  { command: 'oracion', description: 'Enviar una petición de oración' },
  { command: 'versiculo', description: 'Recibir una promesa bíblica' },
  { command: 'plan', description: 'Plan de 7 Días de Fe' },
  { command: 'consejo', description: 'Hablar con el consejero bíblico' },
  { command: 'jesus', description: 'Conocer a Jesús / Oración de fe' },
  { command: 'tiktok', description: 'TikTok oficial @pulso.de.fe' },
  { command: 'suscribir', description: 'Recibir devocional diario' },
  { command: 'desuscribir', description: 'Cancelar devocional diario' },
  { command: 'nuevo', description: 'Reiniciar conversación con el consejero' },
  { command: 'cancelar', description: 'Cancelar acción actual' },
  { command: 'ayuda', description: 'Ver lista de comandos' }
];

const MAX_HISTORY_MESSAGES = 8;

const BOTIQUIN_CATEGORIAS = {
  paz: {
    nombre: 'Paz y Ansiedad',
    emoji: '🕊️',
    versiculos: [
      {
        cita: 'Filipenses 4:6-7',
        texto: 'Por nada estéis afanosos, sino sean conocidas vuestras peticiones delante de Dios en toda oración y ruego, con acción de gracias. Y la paz de Dios, que sobrepasa todo entendimiento, guardará vuestros corazones y vuestros pensamientos en Cristo Jesús.',
        oracion: 'Padre Celestial, te entrego toda ansiedad y preocupación. Recibo Tu paz sobrenatural sobre mi mente y corazón ahora mismo. En el nombre de Jesús, Amén.'
      },
      {
        cita: 'Juan 14:27',
        texto: 'La paz os dejo, mi paz os doy; yo no os la doy como el mundo la da. No se turbe vuestro corazón, ni tenga miedo.',
        oracion: 'Señor Jesús, abrazo Tu paz que calma toda tormenta. Renuncio al miedo y descanso en Tu soberanía. Amén.'
      },
      {
        cita: 'Salmos 4:8',
        texto: 'En paz me acostaré, y asimismo dormiré; porque solo tú, Jehová, me haces vivir confiado.',
        oracion: 'Dios mío, quita todo insomnio y pensamiento intranquilo. Me cobijo bajo Tus alas y descanso en completa paz. Amén.'
      }
    ]
  },
  sanidad: {
    nombre: 'Sanidad y Salud',
    emoji: '🌿',
    versiculos: [
      {
        cita: 'Jeremías 30:17',
        texto: 'Mas yo haré venir sanidad para ti, y sanaré tus heridas, dice Jehová.',
        oracion: 'Señor Dios, Tú eres mi sanador por excelencia. Trae salud y restauración a mi cuerpo y alma. Amén.'
      },
      {
        cita: 'Isaías 53:5',
        texto: 'Mas él herido fue por nuestras rebeliones, molido por nuestros pecados; el castigo de nuestra paz fue sobre él, y por su llaga fuimos nosotros curados.',
        oracion: 'Jesucristo, gracias por pagar en la cruz por mi sanidad. Declaro por fe que por Tus llagas he sido curado/a. Amén.'
      },
      {
        cita: 'Salmos 103:2-3',
        texto: 'Bendice, alma mía, a Jehová, y no olvides ninguno de sus beneficios. Él es quien perdona todas tus iniquidades, el que sana todas tus dolencias.',
        oracion: 'Padre Amado, bendigo Tu nombre y declaro sanidad sobre cada célula y órgano de mi ser. Amén.'
      }
    ]
  },
  fortaleza: {
    nombre: 'Fortaleza y Ánimo',
    emoji: '⚡',
    versiculos: [
      {
        cita: 'Isaías 40:29-31',
        texto: 'Él da esfuerzo al cansado, y multiplica las fuerzas al que no tiene ningunas... los que esperan a Jehová tendrán nuevas fuerzas; levantarán alas como las águilas.',
        oracion: 'Señor, reconozco mi cansancio pero confío en que Tu Santo Espíritu renueva mis fuerzas como las águilas. Amén.'
      },
      {
        cita: 'Isaías 41:10',
        texto: 'No temas, porque yo estoy contigo; no desmayes, porque yo soy tu Dios que te esfuerzo; siempre te ayudaré, siempre te sustentaré con la diestra de mi justicia.',
        oracion: 'Dios todopoderoso, gracias por sostenerme firmemente de Tu mano. No temeré porque Tú vas conmigo. Amén.'
      },
      {
        cita: 'Filipenses 4:13',
        texto: 'Todo lo puedo en Cristo que me fortalece.',
        oracion: 'Jesús, en Ti hallo la capacidad y el poder para superar cualquier obstáculo hoy. Amén.'
      }
    ]
  },
  provision: {
    nombre: 'Provisión y Trabajo',
    emoji: '💼',
    versiculos: [
      {
        cita: 'Filipenses 4:19',
        texto: 'Mi Dios, pues, suplirá todo lo que os falta conforme a sus riquezas en gloria en Cristo Jesús.',
        oracion: 'Dios proveedor, abro mis manos y confío en que abrirás puertas de bendición y sustento para mí y mi familia. Amén.'
      },
      {
        cita: 'Salmos 23:1',
        texto: 'Jehová es mi pastor; nada me faltará.',
        oracion: 'Señor Jesús, Buen Pastor, descanso sabiendo que en Tus pastos verdes siempre tengo suficiente. Amén.'
      },
      {
        cita: 'Mateo 6:33',
        texto: 'Mas buscad primeramente el reino de Dios y su justicia, y todas estas cosas os serán añadidas.',
        oracion: 'Padre Celestial, pongo Tu reino en primer lugar en mi vida y confío en Tus añadiduras de gracia. Amén.'
      }
    ]
  },
  consuelo: {
    nombre: 'Consuelo y Esperanza',
    emoji: '💔',
    versiculos: [
      {
        cita: 'Salmos 34:18',
        texto: 'Cercano está Jehová a los quebrantados de corazón; y salva a los contritos de espíritu.',
        oracion: 'Señor, en medio de este dolor siento Tu presencia sanadora. Abrázame y seca mis lágrimas hoy. Amén.'
      },
      {
        cita: 'Mateo 11:28',
        texto: 'Venid a mí todos los que estáis trabajados y cargados, y yo os haré descansar.',
        oracion: 'Jesús, vengo a Ti con todas mis cargas. Recibo Tu descanso y alivio en mi alma. Amén.'
      },
      {
        cita: 'Jeremías 29:11',
        texto: 'Porque yo sé los pensamientos que tengo acerca de vosotros, dice Jehová, pensamientos de paz, y no de mal, para daros el fin que esperáis.',
        oracion: 'Dios de mi vida, sé que Tu futuro para mí está lleno de esperanza y victoria. Amén.'
      }
    ]
  }
};

function buildMainMenuKeyboard(siteUrl) {
  const cleanUrl = (siteUrl || 'https://pulsodefe.org').replace(/\/+$/, '');
  const rows = [
    [
      { text: '🙏 Pedir Oración', callback_data: 'menu:oracion' },
      { text: '📖 Versículo de Hoy', callback_data: 'menu:versiculo' }
    ],
    [
      { text: '💊 Botiquín para el Alma', callback_data: 'menu:botiquin' },
      { text: '💬 Consejero Bíblico', callback_data: 'menu:consejo' }
    ],
    [
      { text: '📅 Plan 7 Días', callback_data: 'menu:plan' },
      { text: '🌅 Devocional Diario', callback_data: 'menu:suscribir' }
    ],
    [
      { text: '✝️ Conocer a Jesús', callback_data: 'menu:jesus' },
      { text: '⛪ Dónde Congregarse', url: `${cleanUrl}/congregarse` }
    ],
    [
      { text: '📖 Biblia Online', url: `${cleanUrl}/biblia` },
      { text: '🎵 Alabanza y Paz', url: `${cleanUrl}/alabanza` }
    ],
    [
      { text: '🎵 TikTok @pulso.de.fe', url: 'https://www.tiktok.com/@pulso.de.fe' },
      { text: '🌐 pulsodefe.org', url: cleanUrl }
    ]
  ];
  return { inline_keyboard: rows };
}

function buildBotiquinKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: '🕊️ Paz y Ansiedad', callback_data: 'botiquin:paz' },
        { text: '🌿 Sanidad y Salud', callback_data: 'botiquin:sanidad' }
      ],
      [
        { text: '⚡ Fortaleza y Ánimo', callback_data: 'botiquin:fortaleza' },
        { text: '💼 Provisión y Trabajo', callback_data: 'botiquin:provision' }
      ],
      [
        { text: '💔 Consuelo y Esperanza', callback_data: 'botiquin:consuelo' }
      ],
      [
        { text: '⬅️ Menú Principal', callback_data: 'menu:inicio' }
      ]
    ]
  };
}

function formatBotiquinMessage(catKey) {
  const cat = BOTIQUIN_CATEGORIAS[catKey] || BOTIQUIN_CATEGORIAS.paz;
  const list = cat.versiculos;
  const v = list[Math.floor(Math.random() * list.length)];
  return (
    `💊 <b>Botiquín para el Alma — ${cat.emoji} ${escapeHtml(cat.nombre)}</b>\n\n` +
    `📖 <i>"${escapeHtml(v.texto)}"</i>\n— <b>${escapeHtml(v.cita)}</b>\n\n` +
    `🙏 <b>Oración guiada:</b>\n<i>"${escapeHtml(v.oracion)}"</i>\n\n` +
    `🌐 Más promesas en <a href="https://pulsodefe.org/promesas">pulsodefe.org/promesas</a>\n` +
    `🎵 Videos en <a href="https://www.tiktok.com/@pulso.de.fe">TikTok @pulso.de.fe</a>`
  );
}

function buildPlanKeyboard(currentDay) {
  const row1 = [1, 2, 3, 4].map((d) => ({
    text: d === currentDay ? `• Día ${d} •` : `Día ${d}`,
    callback_data: `plan:${d}`
  }));
  const row2 = [5, 6, 7].map((d) => ({
    text: d === currentDay ? `• Día ${d} •` : `Día ${d}`,
    callback_data: `plan:${d}`
  }));
  const row3 = [{ text: '⬅️ Menú principal', callback_data: 'menu:inicio' }];
  return { inline_keyboard: [row1, row2, row3] };
}

function buildVerseKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: '📖 Versículo de Hoy', callback_data: 'menu:versiculo_hoy' },
        { text: '🔄 Otra Promesa', callback_data: 'menu:versiculo_random' }
      ],
      [
        { text: '🌅 Devocional diario', callback_data: 'menu:suscribir' },
        { text: '⬅️ Menú principal', callback_data: 'menu:inicio' }
      ]
    ]
  };
}

function buildJesusKeyboard() {
  return {
    inline_keyboard: [
      [{ text: '🙏 Hacer la oración de fe', callback_data: 'jesus:aceptar' }],
      [
        { text: '💬 Tengo dudas', callback_data: 'menu:consejo' },
        { text: '⬅️ Menú principal', callback_data: 'menu:inicio' }
      ]
    ]
  };
}

async function tgApi(token, method, payload = undefined, timeoutMs = 35000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: payload !== undefined ? JSON.stringify(payload) : undefined
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data.ok) {
      throw new Error((data && data.description) || `Telegram HTTP ${resp.status}`);
    }
    return data.result;
  } finally {
    clearTimeout(timer);
  }
}

function startTelegramBot(deps) {
  const {
    db,
    getConfigValue,
    setConfigValue,
    askGemini,
    notifyTelegram,
    checkPassword,
    getStats,
    getRadarSummaryHtml,
    escapeHtml,
    plan7Dias,
    pastoralPrompt,
    siteUrl = '',
    getDailyAgentContent
  } = deps;

  const pendingPrayerChats = new Set();
  const chatHistories = new Map();
  let commandsRegisteredForToken = '';
  let offset = 0;
  let stopped = false;
  let pollingConflictReported = false;

  async function getDailyVerse() {
    if (typeof getDailyAgentContent === 'function') {
      try {
        const d = await getDailyAgentContent(false);
        if (d && d.versiculo && d.cita) return d;
      } catch (_e) {}
    }
    const raw = getConfigValue('daily_agent_json', '');
    if (raw) {
      try {
        const d = JSON.parse(raw);
        if (d && d.versiculo && d.cita) return d;
      } catch (_e) {}
    }
    return null;
  }

  function markdownToTelegramHtml(text) {
    let out = escapeHtml(text);
    out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2">$1</a>');
    out = out.replace(/`([^`\n]+)`/g, '<code>$1</code>');
    out = out.replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>');
    out = out.replace(/^\s*[-*]\s+/gm, '• ');
    out = out.replace(/\*([^*\n]+)\*/g, '<i>$1</i>');
    return out;
  }

  async function sendMsg(token, chatId, text, extra = {}) {
    return tgApi(token, 'sendMessage', {
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
      ...extra
    });
  }

  async function editOrSendMsg(token, chatId, messageId, text, extra = {}) {
    if (messageId) {
      try {
        return await tgApi(token, 'editMessageText', {
          chat_id: chatId,
          message_id: messageId,
          text,
          parse_mode: 'HTML',
          disable_web_page_preview: true,
          ...extra
        });
      } catch (err) {
        if (String(err.message || '').includes('message is not modified')) {
          return null;
        }
      }
    }
    return sendMsg(token, chatId, text, extra);
  }

  function getUserDisplayName(user = {}) {
    return (
      [user.first_name, user.last_name].filter(Boolean).join(' ').trim() ||
      user.username ||
      'Hermano/a en Telegram'
    );
  }

  const ORACION_PROMPT =
    '🙏 <b>Buzón de Oración — Pulso de Fe</b>\n\n' +
    'Escribe ahora tu petición de oración en un mensaje y con mucho amor estaremos orando por ti.\n\n' +
    'También puedes compartirla en nuestro <a href="https://pulsodefe.org/oracion">Muro de Oración</a>.\n\n' +
    '<i>(Si deseas cancelar, escribe /cancelar)</i>';

  const NUEVA_CHARLA_MSG =
    '🔄 <b>Nueva conversación iniciada</b>\n\n' +
    'Estoy aquí para escucharte, acompañarte con la Palabra de Dios y orar por ti. Cuéntame, ¿en qué puedo ayudarte hoy?\n\n' +
    '🌐 <a href="https://pulsodefe.org/oracion">Muro de Oración</a> · <a href="https://pulsodefe.org/promesas">Promesas Bíblicas</a>';

  const CONSEJERO_GREETING =
    `🕊️ ¡Hola! Es un gusto saludarte. Soy el consejero bíblico del ministerio <b>Pulso de Fe</b>. Estoy aquí para escucharte, brindarte consuelo a través de la Palabra de Dios y orar por cualquier necesidad que tengas en este momento.\n\n` +
    `Recuerda que el Señor está cerca de todos los que le invocan (Salmos 145:18). Si estás pasando por un momento difícil o simplemente buscas crecer en tu relación con Jesús, cuenta con mi apoyo y el de nuestro ministerio liderado por el Evangelista Santiago Delgado.\n\n` +
    `¿Hay algo específico por lo que te gustaría que oráramos hoy? También puedes visitar nuestro <a href="https://pulsodefe.org/oracion">Muro de Oración</a> para compartir tu petición o fortalecerte con las <a href="https://pulsodefe.org/promesas">Promesas Bíblicas</a> que Dios tiene para ti.`;

  function formatWelcomeText(adminChatId) {
    const linkHint = !adminChatId
      ? `\n\n🔐 <i>Si eres el administrador, vincula este chat para recibir notificaciones con:</i>\n<code>/vincular TU_CONTRASEÑA</code>`
      : '';
    return `${CONSEJERO_GREETING}${linkHint}`;
  }

  function formatPlanDay(dayNum) {
    const day = plan7Dias.find((d) => d.dia === dayNum) || plan7Dias[0];
    return (
      `📅 <b>Plan de 7 Días — Día ${day.dia}: ${escapeHtml(day.titulo)}</b>\n\n` +
      `📖 <i>"${escapeHtml(day.versiculo)}"</i>\n— <b>${escapeHtml(day.cita)}</b>\n\n` +
      `💡 <b>Reflexión:</b> ${escapeHtml(day.reflexion)}\n\n` +
      `✨ <b>Paso de hoy:</b> ${escapeHtml(day.accion)}`
    );
  }

  function formatVerseMessage(v) {
    return (
      `📖 <b>Promesa Bíblica — ${escapeHtml(v.tema)}</b>\n\n` +
      `<i>"${escapeHtml(v.texto)}"</i>\n— <b>${escapeHtml(v.cita)}</b>\n\n` +
      `🌐 <a href="https://pulsodefe.org">pulsodefe.org</a>`
    );
  }

  function formatDailyVerseMessage(daily) {
    let msg = `📖 <b>Versículo del Día (${escapeHtml(daily.date || 'Hoy')})</b>\n\n` +
      `<i>"${escapeHtml(daily.versiculo)}"</i>\n— <b>${escapeHtml(daily.cita)}</b>`;
    if (daily.reflexion) {
      msg += `\n\n💡 <b>Reflexión:</b>\n${escapeHtml(daily.reflexion)}`;
    }
    if (daily.oracion) {
      msg += `\n\n🙏 <b>Oración:</b>\n<i>${escapeHtml(daily.oracion)}</i>`;
    }
    msg += `\n\n🌐 <a href="https://pulsodefe.org">pulsodefe.org</a>`;
    return msg;
  }

  function getJesusMessage() {
    return (
      `✝️ <b>Conoce a Jesús — Un Nuevo Comienzo</b>\n\n` +
      `Dios te ama con amor eterno y tiene un propósito de paz para tu vida. No importa tu pasado ni las cargas que hoy lleves: Jesús murió y resucitó para darte perdón, paz y vida nueva.\n\n` +
      `📖 <i>"Mas a todos los que le recibieron, a los que creen en su nombre, les dio potestad de ser hechos hijos de Dios."</i> — <b>Juan 1:12</b>\n\n` +
      `Si deseas abrir tu corazón a Jesús hoy, presiona el botón de abajo para hacer juntos una oración de fe.`
    );
  }

  async function registerCommandsIfNeeded(token) {
    if (commandsRegisteredForToken === token) return;
    try {
      await tgApi(token, 'setMyCommands', { commands: BOT_COMMANDS }, 10000);
      await tgApi(
        token,
        'setMyDescription',
        {
          description:
            '🕊️ Bienvenido al canal oficial de Pulso de Fe (Evangelista Santiago Delgado).\n\nAquí puedes:\n🙏 Enviar tus peticiones de oración\n💊 Botiquín para el Alma (Promesas de fe)\n📖 Leer la Biblia Online y Versículo del Día\n🌅 Recibir el devocional diario\n🎵 Escuchar alabanza y adoración continua\n💬 Conversar con nuestro consejero pastoral con IA\n\n🌐 Web: https://pulsodefe.org\n🎵 TikTok: https://www.tiktok.com/@pulso.de.fe'
        },
        10000
      ).catch(() => {});
      await tgApi(
        token,
        'setMyShortDescription',
        {
          short_description:
            'Pulso de Fe — Oración, Botiquín para el Alma, Biblia Online y Consejería Bíblica. https://pulsodefe.org'
        },
        10000
      ).catch(() => {});
      commandsRegisteredForToken = token;
    } catch (err) {
      console.warn('Telegram setMyCommands warning:', err.message);
    }
  }

  async function savePrayerAndReply(token, chatId, user, mensaje) {
    tgApi(token, 'sendChatAction', { chat_id: chatId, action: 'typing' }, 5000).catch(() => {});
    const nombre = getUserDisplayName(user);
    const createdAt = new Date().toISOString();
    const info = db
      .prepare(
        `INSERT INTO oraciones (nombre, ciudad, motivo, mensaje, tipo, canal, estado, ip, publica, tg_chat_id, amen_count, created_at)
         VALUES (?, '', 'Telegram', ?, 'peticion', 'telegram', 'recibida', '', 0, ?, 0, ?)`
      )
      .run(nombre.slice(0, 120), mensaje.slice(0, 2000), String(chatId), createdAt);

    const adminChatId = getConfigValue('telegram_chat_id', process.env.TELEGRAM_CHAT_ID);
    if (adminChatId && String(adminChatId) !== String(chatId)) {
      const prayerId = info.lastInsertRowid;
      const tgMsg =
        `🙏 <b>Nueva Petición de Oración (Telegram)</b> <code>#${prayerId}</code>\n` +
        `<b>Nombre:</b> ${escapeHtml(nombre)}\n` +
        (user.username ? `<b>Usuario:</b> @${escapeHtml(user.username)}\n` : '') +
        `<b>Mensaje:</b> ${escapeHtml(mensaje)}`;
      notifyTelegram(tgMsg, {
        inline_keyboard: [
          [
            { text: '🙏 Marcar Orando', callback_data: `admin:orando:${prayerId}` },
            { text: '✅ Respondida', callback_data: `admin:respondida:${prayerId}` }
          ],
          [{ text: '🌐 Hacer Pública en Muro', callback_data: `admin:publica:${prayerId}` }]
        ]
      }).catch((err) => console.error('Telegram notify error:', err.message));
    }

    let replyText =
      `🙏 <b>¡Tu petición de oración ha sido recibida!</b>\n\n` +
      `Nuestro equipo estará orando por ti. Dios escucha cada clamor de tu corazón.`;

    try {
      const prompt = `Una persona llamada "${nombre}" compartió esta petición de oración por Telegram: "${mensaje}". Escríbele una respuesta breve de aliento (2 a 3 oraciones) con un versículo bíblico de esperanza apropiado.`;
      const aliento = await askGemini([{ role: 'user', parts: [{ text: prompt }] }], pastoralPrompt, 8000);
      if (aliento) {
        replyText += `\n\n🕊️ ${escapeHtml(aliento)}`;
      }
    } catch (_err) {
      replyText += `\n\n📖 <i>"Echando toda vuestra ansiedad sobre él, porque él tiene cuidado de vosotros."</i> — 1 Pedro 5:7`;
    }

    await sendMsg(token, chatId, replyText, { reply_markup: buildMainMenuKeyboard(siteUrl) });
  }

  async function saveSalvationAndReply(token, chatId, user) {
    const nombre = getUserDisplayName(user);
    const createdAt = new Date().toISOString();
    const mensaje = 'Hice la oración de fe para recibir a Jesús desde el bot de Telegram.';
    const info = db
      .prepare(
        `INSERT INTO oraciones (nombre, ciudad, motivo, mensaje, tipo, canal, estado, ip, publica, tg_chat_id, amen_count, created_at)
         VALUES (?, '', 'Oración de Fe', ?, 'salvacion', 'telegram', 'recibida', '', 0, ?, 0, ?)`
      )
      .run(nombre.slice(0, 120), mensaje, String(chatId), createdAt);

    const adminChatId = getConfigValue('telegram_chat_id', process.env.TELEGRAM_CHAT_ID);
    if (adminChatId && String(adminChatId) !== String(chatId)) {
      const id = info.lastInsertRowid;
      const tgMsg =
        `✝️ <b>¡Nueva Decisión de Fe (Telegram)!</b> <code>#${id}</code>\n` +
        `<b>Nombre:</b> ${escapeHtml(nombre)}\n` +
        (user.username ? `<b>Usuario:</b> @${escapeHtml(user.username)}\n` : '') +
        `<i>Esta persona expresó su deseo de recibir a Jesús.</i>`;
      notifyTelegram(tgMsg).catch((err) => console.error('Telegram notify error:', err.message));
    }

    await sendMsg(
      token,
      chatId,
      `🙌 <b>¡Qué alegría en el cielo por tu decisión, ${escapeHtml(nombre)}!</b>\n\n` +
        `Puedes hacer esta oración sincera desde tu corazón:\n` +
        `<i>"Señor Jesús, te doy gracias porque me amas. Hoy te abro mi corazón, te pido perdón por mis pecados y te recibo como mi Señor y Salvador. Guía mis pasos desde hoy. Amén."</i>\n\n` +
        `Te animamos a comenzar el <b>Plan de 7 Días</b> para dar tus primeros pasos en la fe. ¡No estás solo!`,
      {
        reply_markup: {
          inline_keyboard: [
            [{ text: '📅 Comenzar Plan de 7 Días', callback_data: 'plan:1' }],
            [{ text: '⬅️ Menú principal', callback_data: 'menu:inicio' }]
          ]
        }
      }
    );
  }

  function getTodayCR(date = new Date()) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Costa_Rica' }).format(date);
  }

  function getHourCR(date = new Date()) {
    const raw = Number(
      new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Costa_Rica',
        hour: '2-digit',
        hour12: false
      }).format(date)
    );
    return Number.isFinite(raw) ? raw % 24 : date.getHours();
  }

  function buildDailyDevotionalHtml(daily, now = new Date()) {
    const dayIndex = Math.floor(now.getTime() / 86400000) % VERSICULOS.length;
    const fallbackV = VERSICULOS[dayIndex];
    if (daily && daily.versiculo && daily.cita) {
      return (
        `🌅 <b>Buenos días — Versículo de Hoy (${escapeHtml(daily.cita)})</b>\n\n` +
        `📖 <i>"${escapeHtml(daily.versiculo)}"</i>\n\n` +
        (daily.reflexion ? `💡 <b>Reflexión:</b>\n${escapeHtml(daily.reflexion)}\n\n` : '') +
        (daily.oracion ? `🙏 <b>Oración:</b>\n<i>${escapeHtml(daily.oracion)}</i>\n\n` : '') +
        `🌐 <a href="https://pulsodefe.org">pulsodefe.org</a>\n\n` +
        `Si necesitas oración o acompañamiento, escribe /oracion.`
      );
    }
    return (
      `🌅 <b>Buenos días — Promesa de Hoy (${escapeHtml(fallbackV.tema)})</b>\n\n` +
      `📖 <i>"${escapeHtml(fallbackV.texto)}"</i>\n— <b>${escapeHtml(fallbackV.cita)}</b>\n\n` +
      `🙏 Que la paz de Dios guarde tu corazón hoy. Si necesitas oración, escribe /oracion.`
    );
  }

  async function subscribeDailyDevotional(token, chatId, user) {
    const nombre = getUserDisplayName(user);
    const chatKey = String(chatId);
    const existing = db.prepare('SELECT last_sent_date FROM tg_suscriptores WHERE chat_id = ?').get(chatKey);
    db.prepare(
      `INSERT INTO tg_suscriptores (chat_id, nombre, active, last_sent_date, created_at)
       VALUES (?, ?, 1, '', ?)
       ON CONFLICT(chat_id) DO UPDATE SET active = 1, nombre = excluded.nombre`
    ).run(chatKey, nombre.slice(0, 120), new Date().toISOString());
    await sendMsg(
      token,
      chatId,
      '🌅 <b>¡Te has suscrito al Devocional Diario!</b>\n\nCada mañana a las 7:00 a.m. (hora Costa Rica) recibirás el versículo y devocional del día. Si deseas cancelar en cualquier momento, escribe /desuscribir.',
      {
        reply_markup: {
          inline_keyboard: [[{ text: '⬅️ Menú principal', callback_data: 'menu:inicio' }]]
        }
      }
    );
    const today = getTodayCR();
    if (!existing || existing.last_sent_date !== today) {
      try {
        const daily = await getDailyVerse();
        const msgText = buildDailyDevotionalHtml(daily);
        await sendMsg(token, chatId, msgText);
        db.prepare('UPDATE tg_suscriptores SET last_sent_date = ? WHERE chat_id = ?').run(today, chatKey);
      } catch (err) {
        console.error('Telegram instant daily verse error:', err.message);
      }
    }
  }

  async function handlePastoralChat(token, chatId, text) {
    tgApi(token, 'sendChatAction', { chat_id: chatId, action: 'typing' }, 5000).catch(() => {});
    const history = chatHistories.get(chatId) || [];
    const contents = [...history, { role: 'user', parts: [{ text: text.slice(0, 1000) }] }];

    try {
      const reply = await askGemini(contents, pastoralPrompt, 12000);
      const updated = [
        ...contents,
        { role: 'model', parts: [{ text: reply }] }
      ].slice(-MAX_HISTORY_MESSAGES);
      chatHistories.set(chatId, updated);
      await sendMsg(token, chatId, `🕊️ ${markdownToTelegramHtml(reply)}`, {
        reply_markup: {
          inline_keyboard: [
            [
              { text: '🙏 Pedir Oración', callback_data: 'menu:oracion' },
              { text: '🔄 Nueva charla', callback_data: 'consejo:nuevo' }
            ]
          ]
        }
      });
    } catch (_err) {
      await sendMsg(
        token,
        chatId,
        `🕊️ Gracias por escribirnos. En este momento no puedo conectar con el consejero automático, pero puedes enviar tu petición con /oracion o recibir una promesa con /versiculo.\n\n` +
          `También puedes visitar nuestro <a href="https://pulsodefe.org/oracion">Muro de Oración</a> o leer las <a href="https://pulsodefe.org/promesas">Promesas Bíblicas</a>.\n\n` +
          `📖 <i>"Jehová está cerca de los quebrantados de corazón."</i> — Salmos 34:18`
      );
    }
  }

  async function handleUpdate(token, update) {
    if (update.callback_query) {
      const cq = update.callback_query;
      const chatId = cq.message && cq.message.chat && cq.message.chat.id;
      const messageId = cq.message && cq.message.message_id;
      const data = String(cq.data || '');
      if (!chatId) {
        tgApi(token, 'answerCallbackQuery', { callback_query_id: cq.id }, 5000).catch(() => {});
        return;
      }

      if (data.startsWith('admin:')) {
        const adminChatId = getConfigValue('telegram_chat_id', process.env.TELEGRAM_CHAT_ID);
        if (!adminChatId || String(chatId) !== String(adminChatId)) {
          tgApi(token, 'answerCallbackQuery', { callback_query_id: cq.id, text: 'Solo para administrador.', show_alert: true }, 5000).catch(() => {});
          return;
        }
        const [, action, idStr] = data.split(':');
        const id = Number(idStr);
        if (!Number.isInteger(id) || id <= 0) {
          tgApi(token, 'answerCallbackQuery', { callback_query_id: cq.id, text: 'ID inválido.' }, 5000).catch(() => {});
          return;
        }
        let statusMsg = '';
        if (action === 'orando') {
          db.prepare("UPDATE oraciones SET estado = 'orando' WHERE id = ?").run(id);
          statusMsg = `🙏 Petición #${id} marcada como "Orando".`;
        } else if (action === 'respondida') {
          db.prepare("UPDATE oraciones SET estado = 'respondida' WHERE id = ?").run(id);
          statusMsg = `✅ Petición #${id} marcada como "Respondida".`;
        } else if (action === 'publica') {
          db.prepare('UPDATE oraciones SET publica = 1 WHERE id = ?').run(id);
          statusMsg = `🌐 Petición #${id} publicada en el Muro de Oración.`;
        }
        tgApi(token, 'answerCallbackQuery', { callback_query_id: cq.id, text: statusMsg || 'Actualizado' }, 5000).catch(() => {});
        if (statusMsg) {
          await sendMsg(token, chatId, statusMsg);
        }
        return;
      }

      tgApi(token, 'answerCallbackQuery', { callback_query_id: cq.id }, 5000).catch(() => {});
      const adminChatId = getConfigValue('telegram_chat_id', process.env.TELEGRAM_CHAT_ID);

      if (data === 'menu:inicio') {
        pendingPrayerChats.delete(chatId);
        await editOrSendMsg(token, chatId, messageId, formatWelcomeText(adminChatId), {
          reply_markup: buildMainMenuKeyboard(siteUrl)
        });
      } else if (data === 'menu:oracion') {
        pendingPrayerChats.add(chatId);
        await sendMsg(token, chatId, ORACION_PROMPT);
      } else if (data === 'menu:versiculo' || data === 'menu:versiculo_hoy') {
        const daily = await getDailyVerse();
        const msg = daily ? formatDailyVerseMessage(daily) : formatVerseMessage(VERSICULOS[Math.floor(Math.random() * VERSICULOS.length)]);
        await editOrSendMsg(token, chatId, messageId, msg, {
          reply_markup: buildVerseKeyboard()
        });
      } else if (data === 'menu:versiculo_random') {
        const v = VERSICULOS[Math.floor(Math.random() * VERSICULOS.length)];
        await editOrSendMsg(token, chatId, messageId, formatVerseMessage(v), {
          reply_markup: buildVerseKeyboard()
        });
      } else if (data === 'menu:plan' || data.startsWith('plan:')) {
        const dayNum = data.startsWith('plan:') ? Math.min(Math.max(Number(data.slice(5)) || 1, 1), 7) : 1;
        await editOrSendMsg(token, chatId, messageId, formatPlanDay(dayNum), {
          reply_markup: buildPlanKeyboard(dayNum)
        });
      } else if (data === 'menu:consejo') {
        pendingPrayerChats.delete(chatId);
        await sendMsg(token, chatId, CONSEJERO_GREETING);
      } else if (data === 'consejo:nuevo') {
        pendingPrayerChats.delete(chatId);
        chatHistories.delete(chatId);
        await sendMsg(token, chatId, NUEVA_CHARLA_MSG);
      } else if (data === 'menu:jesus') {
        pendingPrayerChats.delete(chatId);
        await editOrSendMsg(token, chatId, messageId, getJesusMessage(), {
          reply_markup: buildJesusKeyboard()
        });
      } else if (data === 'jesus:aceptar') {
        pendingPrayerChats.delete(chatId);
        await saveSalvationAndReply(token, chatId, cq.from || {});
      } else if (data === 'menu:suscribir') {
        await subscribeDailyDevotional(token, chatId, cq.from || {});
      } else if (data === 'menu:botiquin') {
        await editOrSendMsg(
          token,
          chatId,
          messageId,
          '💊 <b>Botiquín para el Alma — Promesas Bíblicas</b>\n\n¿Qué necesita tu corazón en este momento? Elige una opción para recibir una palabra viva de Dios para tu vida:',
          { reply_markup: buildBotiquinKeyboard() }
        );
      } else if (data.startsWith('botiquin:')) {
        const catKey = data.split(':')[1] || 'paz';
        const msgText = formatBotiquinMessage(catKey);
        await editOrSendMsg(token, chatId, messageId, msgText, {
          reply_markup: {
            inline_keyboard: [
              [
                { text: '🔄 Otra Promesa', callback_data: `botiquin:${catKey}` },
                { text: '💊 Cambiar Tema', callback_data: 'menu:botiquin' }
              ],
              [
                { text: '🙏 Pedir Oración', callback_data: 'menu:oracion' },
                { text: '⬅️ Menú Principal', callback_data: 'menu:inicio' }
              ]
            ]
          }
        });
      }
      return;
    }

    const msg = update.message;
    if (!msg || !msg.chat || typeof msg.text !== 'string') return;
    const chatId = msg.chat.id;
    const text = msg.text.trim();
    if (!text) return;

    const [rawCmd, ...rest] = text.split(/\s+/);
    const cmd = rawCmd.toLowerCase().split('@')[0];
    const argText = rest.join(' ').trim();
    const adminChatId = getConfigValue('telegram_chat_id', process.env.TELEGRAM_CHAT_ID);
    const isAdmin = Boolean(adminChatId && String(chatId) === String(adminChatId));

    if (cmd === '/start') {
      pendingPrayerChats.delete(chatId);
      await sendMsg(token, chatId, formatWelcomeText(adminChatId), {
        reply_markup: buildMainMenuKeyboard(siteUrl)
      });
      return;
    }

    if (cmd === '/cancelar') {
      pendingPrayerChats.delete(chatId);
      await sendMsg(token, chatId, '✅ Acción cancelada. ¿En qué más podemos ayudarte?', {
        reply_markup: buildMainMenuKeyboard(siteUrl)
      });
      return;
    }

    if (cmd === '/nuevo') {
      pendingPrayerChats.delete(chatId);
      chatHistories.delete(chatId);
      await sendMsg(token, chatId, NUEVA_CHARLA_MSG);
      return;
    }

    if (cmd === '/miid') {
      await sendMsg(token, chatId, `🆔 Tu Chat ID de Telegram es: <code>${chatId}</code>`);
      return;
    }

    if (cmd === '/vincular') {
      if (!argText || !checkPassword(argText)) {
        await sendMsg(token, chatId, '❌ Contraseña incorrecta. Usa <code>/vincular CONTRASEÑA_ADMIN</code>.');
        return;
      }
      setConfigValue('telegram_chat_id', String(chatId));
      await sendMsg(
        token,
        chatId,
        `✅ <b>¡Chat vinculado correctamente!</b>\n\n` +
          `Este chat (<code>${chatId}</code>) recibirá todas las notificaciones de nuevas peticiones de oración y decisiones de fe.\n\n` +
          `Comandos de administración disponibles:\n• /radar — Ver Radar LIVE y resumen de visitas\n• /stats — Ver estadísticas\n• /pendientes — Ver últimas peticiones recibidas`
      );
      return;
    }

    if (cmd === '/radar') {
      if (!isAdmin) {
        await sendMsg(token, chatId, '🔒 Este comando es solo para el administrador vinculado.');
        return;
      }
      if (typeof getRadarSummaryHtml === 'function') {
        const summary = await getRadarSummaryHtml();
        await sendMsg(token, chatId, summary);
      } else {
        await sendMsg(token, chatId, 'ℹ️ Radar LIVE no está conectado en esta instancia.');
      }
      return;
    }

    if (cmd === '/stats') {
      if (!isAdmin) {
        await sendMsg(token, chatId, '🔒 Este comando es solo para el administrador vinculado.');
        return;
      }
      const s = getStats();
      await sendMsg(
        token,
        chatId,
        `📊 <b>Estadísticas — Pulso de Fe</b>\n\n` +
          `• Total registros: <b>${s.total}</b>\n` +
          `• Hoy: <b>${s.hoy}</b>\n` +
          `• Peticiones de oración: <b>${s.peticiones}</b>\n` +
          `• Decisiones de fe: <b>${s.salvaciones}</b>\n` +
          `• Pendientes por orar: <b>${s.pendientes}</b>`
      );
      return;
    }

    if (cmd === '/pendientes') {
      if (!isAdmin) {
        await sendMsg(token, chatId, '🔒 Este comando es solo para el administrador vinculado.');
        return;
      }
      const rows = db
        .prepare("SELECT id, nombre, motivo, mensaje, created_at FROM oraciones WHERE estado = 'recibida' ORDER BY id DESC LIMIT 5")
        .all();
      if (rows.length === 0) {
        await sendMsg(token, chatId, '✅ No hay peticiones pendientes en este momento.');
        return;
      }
      const list = rows
        .map((r) => `<b>#${r.id}</b> — ${escapeHtml(r.nombre)} (${escapeHtml(r.motivo)})\n<i>${escapeHtml(r.mensaje.slice(0, 180))}</i>`)
        .join('\n\n');
      await sendMsg(token, chatId, `🙏 <b>Últimas peticiones pendientes:</b>\n\n${list}`);
      return;
    }

    if (cmd === '/horadev') {
      if (!isAdmin) {
        await sendMsg(token, chatId, '🔒 Este comando es solo para el administrador vinculado.');
        return;
      }
      if (!argText) {
        const currentHour = Number(getConfigValue('tg_devotional_hour', '8')) || 8;
        await sendMsg(token, chatId, `⏰ Hora actual del devocional diario: <b>${String(currentHour).padStart(2, '0')}:00</b>.\nPara cambiarla usa: <code>/horadev 7</code> (valores de 0 a 23).`);
        return;
      }
      const h = Number(argText);
      if (!Number.isInteger(h) || h < 0 || h > 23) {
        await sendMsg(token, chatId, '❌ Indica una hora válida entre 0 y 23. Ejemplo: <code>/horadev 7</code>.');
        return;
      }
      setConfigValue('tg_devotional_hour', String(h));
      await sendMsg(token, chatId, `✅ Hora del devocional diario actualizada a las <b>${String(h).padStart(2, '0')}:00</b>.`);
      return;
    }

    if (cmd === '/difusion') {
      if (!isAdmin) {
        await sendMsg(token, chatId, '🔒 Este comando es solo para el administrador vinculado.');
        return;
      }
      if (!argText) {
        await sendMsg(token, chatId, '📢 Uso: <code>/difusion Tu mensaje para los suscriptores</code>');
        return;
      }
      const subs = db.prepare('SELECT chat_id FROM tg_suscriptores WHERE active = 1').all();
      if (subs.length === 0) {
        await sendMsg(token, chatId, 'ℹ️ No hay suscriptores activos en este momento.');
        return;
      }
      let sent = 0;
      let failed = 0;
      const deactivate = db.prepare('UPDATE tg_suscriptores SET active = 0 WHERE chat_id = ?');
      const broadcastText = `🕊️ <b>Mensaje de Pulso de Fe</b>\n\n${escapeHtml(argText)}`;
      for (const s of subs) {
        try {
          await sendMsg(token, s.chat_id, broadcastText);
          sent += 1;
        } catch (err) {
          failed += 1;
          const m = String(err.message || '').toLowerCase();
          if (m.includes('blocked') || m.includes('chat not found') || m.includes('user is deactivated')) {
            deactivate.run(s.chat_id);
          }
        }
      }
      await sendMsg(token, chatId, `📢 <b>Difusión completada:</b>\n• Enviados: <b>${sent}</b>\n• Fallidos: <b>${failed}</b>`);
      return;
    }

    if (cmd === '/oracion') {
      if (argText) {
        pendingPrayerChats.delete(chatId);
        await savePrayerAndReply(token, chatId, msg.from || {}, argText);
      } else {
        pendingPrayerChats.add(chatId);
        await sendMsg(token, chatId, ORACION_PROMPT);
      }
      return;
    }

    if (cmd === '/versiculo') {
      const daily = await getDailyVerse();
      const msg = daily ? formatDailyVerseMessage(daily) : formatVerseMessage(VERSICULOS[Math.floor(Math.random() * VERSICULOS.length)]);
      await sendMsg(token, chatId, msg, {
        reply_markup: buildVerseKeyboard()
      });
      return;
    }

    if (cmd === '/plan') {
      const dayNum = Math.min(Math.max(Number(argText) || 1, 1), 7);
      await sendMsg(token, chatId, formatPlanDay(dayNum), { reply_markup: buildPlanKeyboard(dayNum) });
      return;
    }

    if (cmd === '/jesus') {
      pendingPrayerChats.delete(chatId);
      await sendMsg(token, chatId, getJesusMessage(), {
        reply_markup: buildJesusKeyboard()
      });
      return;
    }

    if (cmd === '/consejo') {
      pendingPrayerChats.delete(chatId);
      if (argText) {
        await handlePastoralChat(token, chatId, argText);
      } else {
        await sendMsg(token, chatId, CONSEJERO_GREETING);
      }
      return;
    }

    if (cmd === '/suscribir') {
      await subscribeDailyDevotional(token, chatId, msg.from || {});
      return;
    }

    if (cmd === '/desuscribir') {
      db.prepare('UPDATE tg_suscriptores SET active = 0 WHERE chat_id = ?').run(String(chatId));
      await sendMsg(token, chatId, '✅ Has cancelado tu suscripción al devocional diario. Puedes volver cuando quieras con /suscribir.');
      return;
    }

    if (cmd === '/biblia') {
      const base = (siteUrl || 'https://pulsodefe.org').replace(/\/$/, '');
      await sendMsg(
        token,
        chatId,
        '📖 <b>Biblia Online — Pulso de Fe</b>\n\nLee, subraya y escucha la Palabra de Dios (RV1960, NTV, LBLA) con música cristiana de fondo y asistente bíblico IA.',
        {
          reply_markup: {
            inline_keyboard: [[{ text: '📖 Abrir Biblia Online', url: `${base}/biblia` }]]
          }
        }
      );
      return;
    }

    if (cmd === '/alabanza') {
      const base = (siteUrl || 'https://pulsodefe.org').replace(/\/$/, '');
      await sendMsg(
        token,
        chatId,
        '🎵 <b>Alabanza y Paz — Pulso de Fe</b>\n\nEscucha música cristiana de adoración e instrumental continuo para tu tiempo de oración.',
        {
          reply_markup: {
            inline_keyboard: [[{ text: '🎵 Abrir Alabanza y Paz', url: `${base}/alabanza` }]]
          }
        }
      );
      return;
    }

    if (cmd === '/botiquin') {
      await sendMsg(
        token,
        chatId,
        '💊 <b>Botiquín para el Alma — Promesas Bíblicas</b>\n\n¿Qué necesita tu corazón en este momento? Elige una opción para recibir una palabra viva de Dios para tu vida:',
        { reply_markup: buildBotiquinKeyboard() }
      );
      return;
    }

    if (cmd === '/tiktok') {
      const tiktokUrl = 'https://www.tiktok.com/@pulso.de.fe';
      await sendMsg(
        token,
        chatId,
        '🎵 <b>TikTok Oficial — Pulso de Fe (@pulso.de.fe)</b>\n\n' +
          'Únete a nuestra comunidad en TikTok para recibir cada día:\n' +
          '• 📖 La Palabra del Día y versículos de esperanza\n' +
          '• 💊 El Botiquín para el Alma en video\n' +
          '• 🙏 Oraciones guiadas y mensajes del Evangelista Santiago Delgado\n\n' +
          '🌐 Sitio oficial: <a href="https://pulsodefe.org">pulsodefe.org</a>',
        {
          reply_markup: {
            inline_keyboard: [
              [{ text: '🎵 Abrir TikTok @pulso.de.fe', url: tiktokUrl }],
              [{ text: '⬅️ Menú Principal', callback_data: 'menu:inicio' }]
            ]
          }
        }
      );
      return;
    }

    if (cmd === '/ayuda' || cmd === '/help') {
      await sendMsg(
        token,
        chatId,
        `🕊️ <b>Comandos de Pulso de Fe</b>\n\n` +
          `/start — Menú principal\n` +
          `/botiquin — Botiquín para el alma (promesas bíblicas)\n` +
          `/biblia — Leer y escuchar la Biblia online\n` +
          `/alabanza — Escuchar música cristiana\n` +
          `/oracion — Enviar una petición de oración\n` +
          `/versiculo — Recibir una promesa bíblica\n` +
          `/plan — Ver el Plan de 7 Días de Fe\n` +
          `/consejo — Hablar con el consejero bíblico\n` +
          `/jesus — Conocer a Jesús / Oración de fe\n` +
          `/tiktok — Ver nuestro TikTok oficial @pulso.de.fe\n` +
          `/suscribir — Recibir devocional diario\n` +
          `/desuscribir — Cancelar devocional diario\n` +
          `/nuevo — Reiniciar conversación con el consejero\n` +
          `/cancelar — Cancelar acción actual\n` +
          `/miid — Ver tu Chat ID de Telegram`,
        { reply_markup: buildMainMenuKeyboard(siteUrl) }
      );
      return;
    }

    if (pendingPrayerChats.has(chatId)) {
      pendingPrayerChats.delete(chatId);
      await savePrayerAndReply(token, chatId, msg.from || {}, text);
      return;
    }

    await handlePastoralChat(token, chatId, text);
  }

  async function pollLoop() {
    while (!stopped) {
      const token = getConfigValue('telegram_bot_token', process.env.TELEGRAM_BOT_TOKEN);
      if (!token) {
        await new Promise((r) => setTimeout(r, 5000));
        continue;
      }
      await registerCommandsIfNeeded(token);
      try {
        const updates = await tgApi(
          token,
          'getUpdates',
          {
            offset,
            timeout: 25,
            allowed_updates: ['message', 'callback_query']
          },
          35000
        );
        pollingConflictReported = false;
        if (Array.isArray(updates)) {
          for (const u of updates) {
            offset = Math.max(offset, u.update_id + 1);
            await handleUpdate(token, u).catch((err) => {
              console.error('Telegram update error:', err.message);
            });
          }
        }
      } catch (err) {
        const conflict = /conflict.*getupdates|terminated by other getupdates/i.test(String(err.message || ''));
        if (conflict) {
          if (!pollingConflictReported) {
            console.error('Telegram polling paused: another instance is polling this bot; retrying in 30 seconds.');
            pollingConflictReported = true;
          }
          await new Promise((r) => setTimeout(r, 30000));
          continue;
        }
        if (err.name !== 'AbortError' && !String(err.message || '').includes('aborted')) {
          console.error('Telegram polling error:', err.message);
        }
        await new Promise((r) => setTimeout(r, 3000));
      }
    }
  }

  async function runDailyDevotional({ force = false, ignoreHour = false } = {}) {
    const now = new Date();
    const targetHourRaw = Number(getConfigValue('tg_devotional_hour', '7'));
    const targetHour = Math.min(Math.max(Number.isFinite(targetHourRaw) ? targetHourRaw : 7, 0), 23);
    if (!force && !ignoreHour && getHourCR(now) < targetHour) {
      return { ok: true, skipped: 'before_hour', sent: 0, failed: 0, total: 0 };
    }
    const today = getTodayCR(now);
    const token = getConfigValue('telegram_bot_token', process.env.TELEGRAM_BOT_TOKEN);
    if (!token) {
      return { ok: false, error: 'El bot de Telegram no está configurado.', sent: 0, failed: 0, total: 0 };
    }

    const subs = force
      ? db.prepare('SELECT chat_id FROM tg_suscriptores WHERE active = 1').all()
      : db.prepare('SELECT chat_id FROM tg_suscriptores WHERE active = 1 AND last_sent_date != ?').all(today);
    if (subs.length === 0) {
      return { ok: true, skipped: 'no_pending_subscribers', sent: 0, failed: 0, total: 0, date: today };
    }

    const daily = await getDailyVerse();
    const msgText = buildDailyDevotionalHtml(daily, now);

    const markSent = db.prepare('UPDATE tg_suscriptores SET last_sent_date = ? WHERE chat_id = ?');
    const deactivate = db.prepare('UPDATE tg_suscriptores SET active = 0 WHERE chat_id = ?');
    let sent = 0;
    let failed = 0;
    for (const s of subs) {
      try {
        await sendMsg(token, s.chat_id, msgText);
        markSent.run(today, s.chat_id);
        sent += 1;
      } catch (err) {
        failed += 1;
        const msg = String(err.message || '').toLowerCase();
        console.error(`Telegram daily devotional error (${s.chat_id}):`, err.message);
        if (msg.includes('blocked') || msg.includes('chat not found') || msg.includes('user is deactivated')) {
          deactivate.run(s.chat_id);
        }
      }
    }
    console.log(`[TG-DAILY] Fecha ${today} (CR) — enviados: ${sent}/${subs.length}, fallidos: ${failed}`);
    return { ok: true, sent, failed, total: subs.length, date: today, cita: daily?.cita || '' };
  }

  const startupTimer = setTimeout(() => {
    runDailyDevotional().catch((err) => console.error('Daily devotional startup error:', err.message));
  }, 15 * 1000);

  const dailyTimer = setInterval(() => {
    runDailyDevotional().catch((err) => console.error('Daily devotional error:', err.message));
  }, 5 * 60 * 1000);

  pollLoop();
  const stop = () => {
    stopped = true;
    clearTimeout(startupTimer);
    clearInterval(dailyTimer);
  };
  stop.sendDailyDevotional = runDailyDevotional;
  return stop;
}

module.exports = { startTelegramBot };
