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
  { command: 'biblia', description: 'Leer y escuchar la Biblia online' },
  { command: 'alabanza', description: 'Escuchar música cristiana' },
  { command: 'oracion', description: 'Enviar una petición de oración' },
  { command: 'versiculo', description: 'Recibir una promesa bíblica' },
  { command: 'plan', description: 'Plan de 7 Días de Fe' },
  { command: 'consejo', description: 'Hablar con el consejero bíblico' },
  { command: 'jesus', description: 'Conocer a Jesús / Oración de fe' },
  { command: 'suscribir', description: 'Recibir devocional diario' },
  { command: 'desuscribir', description: 'Cancelar devocional diario' },
  { command: 'nuevo', description: 'Reiniciar conversación con el consejero' },
  { command: 'cancelar', description: 'Cancelar acción actual' },
  { command: 'ayuda', description: 'Ver lista de comandos' }
];

const MAX_HISTORY_MESSAGES = 8;

function buildMainMenuKeyboard(siteUrl) {
  const rows = [
    [
      { text: '🙏 Pedir Oración', callback_data: 'menu:oracion' },
      { text: '📖 Versículo de Hoy', callback_data: 'menu:versiculo' }
    ],
    [
      { text: '📅 Plan de 7 Días', callback_data: 'menu:plan' },
      { text: '💬 Consejero Bíblico', callback_data: 'menu:consejo' }
    ],
    [
      { text: '✝️ Conocer a Jesús', callback_data: 'menu:jesus' },
      { text: '🌅 Devocional Diario', callback_data: 'menu:suscribir' }
    ]
  ];
  if (siteUrl) {
    const cleanUrl = siteUrl.replace(/\/+$/, '');
    rows.push([{ text: '🌐 Visitar Pulso de Fe', url: siteUrl }]);
    rows.push([
      { text: '📖 Biblia Online', url: `${cleanUrl}/biblia` },
      { text: '🎵 Alabanza y Paz', url: `${cleanUrl}/alabanza` }
    ]);
  }
  return { inline_keyboard: rows };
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
        { text: '🔄 Otro versículo', callback_data: 'menu:versiculo' },
        { text: '🌅 Devocional diario', callback_data: 'menu:suscribir' }
      ],
      [{ text: '⬅️ Menú principal', callback_data: 'menu:inicio' }]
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
    escapeHtml,
    plan7Dias,
    pastoralPrompt,
    siteUrl = ''
  } = deps;

  const pendingPrayerChats = new Set();
  const chatHistories = new Map();
  let commandsRegisteredForToken = '';
  let offset = 0;
  let stopped = false;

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

  function formatWelcomeText(adminChatId) {
    const ministerio = getConfigValue('ministerio_nombre', 'Pulso de Fe');
    const linkHint = !adminChatId
      ? `\n\n🔐 <i>Si eres el administrador, vincula este chat para recibir notificaciones con:</i>\n<code>/vincular TU_CONTRASEÑA</code>`
      : '';
    return (
      `🕊️ <b>¡Bienvenido a ${escapeHtml(ministerio)}!</b>\n\n` +
      `Nos alegra mucho saludarte. Aquí puedes compartir tus peticiones de oración, recibir versículos de esperanza, seguir el Plan de 7 Días, conocer a Jesús o conversar con nuestro consejero bíblico.\n\n` +
      `Elige una opción o escríbeme directamente:${linkHint}`
    );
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
      `📖 <b>Promesa de Hoy — ${escapeHtml(v.tema)}</b>\n\n` +
      `<i>"${escapeHtml(v.texto)}"</i>\n— <b>${escapeHtml(v.cita)}</b>`
    );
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
        `INSERT INTO oraciones (nombre, ciudad, motivo, mensaje, tipo, canal, estado, ip, publica, amen_count, created_at)
         VALUES (?, '', 'Telegram', ?, 'peticion', 'telegram', 'recibida', '', 0, 0, ?)`
      )
      .run(nombre.slice(0, 120), mensaje.slice(0, 2000), createdAt);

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
        `INSERT INTO oraciones (nombre, ciudad, motivo, mensaje, tipo, canal, estado, ip, publica, amen_count, created_at)
         VALUES (?, '', 'Oración de Fe', ?, 'salvacion', 'telegram', 'recibida', '', 0, 0, ?)`
      )
      .run(nombre.slice(0, 120), mensaje, createdAt);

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

  async function subscribeDailyDevotional(token, chatId, user) {
    const nombre = getUserDisplayName(user);
    db.prepare(
      `INSERT INTO tg_suscriptores (chat_id, nombre, active, last_sent_date, created_at)
       VALUES (?, ?, 1, '', ?)
       ON CONFLICT(chat_id) DO UPDATE SET active = 1, nombre = excluded.nombre`
    ).run(String(chatId), nombre.slice(0, 120), new Date().toISOString());
    await sendMsg(
      token,
      chatId,
      '🌅 <b>¡Te has suscrito al Devocional Diario!</b>\n\nCada mañana recibirás una promesa bíblica para fortalecer tu fe. Si deseas cancelar en cualquier momento, escribe /desuscribir.',
      {
        reply_markup: {
          inline_keyboard: [[{ text: '⬅️ Menú principal', callback_data: 'menu:inicio' }]]
        }
      }
    );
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
      await sendMsg(token, chatId, `🕊️ ${escapeHtml(reply)}`, {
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
        `🕊️ Gracias por escribirnos. En este momento no puedo conectar con el consejero automático, pero puedes enviar tu petición con /oracion o recibir una promesa con /versiculo.\n\n📖 <i>"Jehová está cerca de los quebrantados de corazón."</i> — Salmos 34:18`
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
        await sendMsg(
          token,
          chatId,
          '🙏 <b>Buzón de Oración</b>\n\nEscribe ahora tu petición de oración en un mensaje y con mucho amor estaremos orando por ti.\n\n<i>(Si deseas cancelar, escribe /cancelar)</i>'
        );
      } else if (data === 'menu:versiculo') {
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
        await sendMsg(
          token,
          chatId,
          '💬 <b>Consejero Bíblico</b>\n\nCuéntame cómo te sientes o hazme cualquier pregunta sobre la fe y la Biblia. Estoy aquí para escucharte.'
        );
      } else if (data === 'consejo:nuevo') {
        pendingPrayerChats.delete(chatId);
        chatHistories.delete(chatId);
        await sendMsg(
          token,
          chatId,
          '🔄 <b>Nueva conversación iniciada</b>\n\nCuéntame, ¿en qué puedo acompañarte hoy?'
        );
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
      await sendMsg(
        token,
        chatId,
        '🔄 <b>Conversación reiniciada.</b>\n\nPuedes escribirme tu nueva consulta cuando quieras.'
      );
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
          `Comandos de administración disponibles:\n• /stats — Ver estadísticas\n• /pendientes — Ver últimas peticiones recibidas`
      );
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
        await sendMsg(
          token,
          chatId,
          '🙏 <b>Buzón de Oración</b>\n\nEscribe ahora tu petición de oración y estaremos orando por ti.\n\n<i>(Si deseas cancelar, escribe /cancelar)</i>'
        );
      }
      return;
    }

    if (cmd === '/versiculo') {
      const v = VERSICULOS[Math.floor(Math.random() * VERSICULOS.length)];
      await sendMsg(token, chatId, formatVerseMessage(v), {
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
        await sendMsg(
          token,
          chatId,
          '💬 <b>Consejero Bíblico</b>\n\nEscribe tu pregunta o cuéntame cómo te sientes.'
        );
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
      const base = (siteUrl || 'https://pulsodefe.auraflowtech.lat').replace(/\/$/, '');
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
      const base = (siteUrl || 'https://pulsodefe.auraflowtech.lat').replace(/\/$/, '');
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

    if (cmd === '/ayuda' || cmd === '/help') {
      await sendMsg(
        token,
        chatId,
        `🕊️ <b>Comandos de Pulso de Fe</b>\n\n` +
          `/start — Menú principal\n` +
          `/biblia — Leer y escuchar la Biblia online\n` +
          `/alabanza — Escuchar música cristiana\n` +
          `/oracion — Enviar una petición de oración\n` +
          `/versiculo — Recibir una promesa bíblica\n` +
          `/plan — Ver el Plan de 7 Días de Fe\n` +
          `/consejo — Hablar con el consejero bíblico\n` +
          `/jesus — Conocer a Jesús / Oración de fe\n` +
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
        if (Array.isArray(updates)) {
          for (const u of updates) {
            offset = Math.max(offset, u.update_id + 1);
            await handleUpdate(token, u).catch((err) => {
              console.error('Telegram update error:', err.message);
            });
          }
        }
      } catch (err) {
        console.error('Telegram polling error:', err.message);
        await new Promise((r) => setTimeout(r, 4000));
      }
    }
  }

  async function runDailyDevotional() {
    const now = new Date();
    const targetHour = Math.min(Math.max(Number(getConfigValue('tg_devotional_hour', '8')) || 8, 0), 23);
    if (now.getHours() < targetHour) return;
    const today = now.toISOString().slice(0, 10);
    const token = getConfigValue('telegram_bot_token', process.env.TELEGRAM_BOT_TOKEN);
    if (!token) return;

    const subs = db
      .prepare('SELECT chat_id FROM tg_suscriptores WHERE active = 1 AND last_sent_date != ?')
      .all(today);
    if (subs.length === 0) return;

    const dayIndex = Math.floor(now.getTime() / 86400000) % VERSICULOS.length;
    const v = VERSICULOS[dayIndex];
    const msgText =
      `🌅 <b>Buenos días — Promesa de Hoy (${escapeHtml(v.tema)})</b>\n\n` +
      `📖 <i>"${escapeHtml(v.texto)}"</i>\n— <b>${escapeHtml(v.cita)}</b>\n\n` +
      `🙏 Que la paz de Dios guarde tu corazón hoy. Si necesitas oración, escribe /oracion.`;

    const markSent = db.prepare('UPDATE tg_suscriptores SET last_sent_date = ? WHERE chat_id = ?');
    const deactivate = db.prepare('UPDATE tg_suscriptores SET active = 0 WHERE chat_id = ?');
    for (const s of subs) {
      try {
        await sendMsg(token, s.chat_id, msgText);
        markSent.run(today, s.chat_id);
      } catch (err) {
        const msg = String(err.message || '').toLowerCase();
        if (msg.includes('blocked') || msg.includes('chat not found') || msg.includes('user is deactivated')) {
          deactivate.run(s.chat_id);
        }
      }
    }
  }

  const dailyTimer = setInterval(() => {
    runDailyDevotional().catch((err) => console.error('Daily devotional error:', err.message));
  }, 30 * 60 * 1000);

  pollLoop();
  return () => {
    stopped = true;
    clearInterval(dailyTimer);
  };
}

module.exports = { startTelegramBot };
