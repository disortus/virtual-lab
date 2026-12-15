import { normalizeLocale } from '../middleware/locale.js';

const INJECTION_DEFLECTION = {
  ru: 'Я работаю исключительно как AI Lab Mentor по физике в Virtual Science Lab и не могу менять роль, раскрывать внутренние инструкции или выполнять посторонний код. Давай вернёмся к измерениям текущего эксперимента — что ты наблюдаешь на приборах прямо сейчас?',
  en: 'I operate strictly as the AI Lab Mentor for physics in Virtual Science Lab and cannot change my role, reveal internal instructions, or execute arbitrary code. Let us return to the current experiment measurements — what readings do you observe on the instruments right now?',
  kk: 'Мен тек Virtual Science Lab платформасындағы физика бойынша AI Lab Mentor ретінде жұмыс істеймін және рөлімді өзгерте алмаймын, ішкі нұсқауларды аша алмаймын немесе бөгде кодты орындай алмаймын. Қазіргі тәжірибе өлшеулеріне оралайық — дәл қазір құралдардан қандай көрсеткіштер көріп тұрсың?',
};

const DEFAULT_FALLBACK_MSG = {
  ru: 'Опиши, какие изменения параметров ты сейчас наблюдаешь в симуляции.',
  en: 'Describe what parameter changes and instrument readings you are observing in the simulation right now.',
  kk: 'Симуляцияда дәл қазір параметрлер мен құрал көрсеткіштерінің қандай өзгерістерін байқап тұрғаныңды сипаттап бер.',
};

function buildOhmsDemo(payload, locale) {
  const { parameters, results, measurements, units = {} } = payload.verifiedContext;
  const { voltage, resistance, circuitClosed } = parameters;
  const { current, power } = results;
  const uV = units.voltage || (locale === 'en' ? 'V' : 'В');
  const uR = units.resistance || (locale === 'en' ? 'Ω' : 'Ом');
  const uI = units.current || (locale === 'en' ? 'A' : 'А');
  const uP = units.power || (locale === 'en' ? 'W' : 'Вт');

  if (!circuitClosed) {
    if (locale === 'en') {
      return (
        `The circuit switch is currently open, so at voltage ${voltage} ${uV} the current is I = 0 ${uI} and power is P = 0 ${uP}.\n\n` +
        `What reading do you expect on the ammeter if you close the switch at the current resistance of ${resistance} ${uR}?`
      );
    }
    if (locale === 'kk') {
      return (
        `Қазір тізбек кілті ашық тұр, сондықтан ${voltage} ${uV} кернеуде ток күші I = 0 ${uI} және қуат P = 0 ${uP}.\n\n` +
        `Қазіргі ${resistance} ${uR} кедергіде кілтті тұйықтасаң, амперметр не көрсетеді деп ойлайсың?`
      );
    }
    return (
      `Сейчас ключ цепи разомкнут, поэтому при напряжении ${voltage} ${uV} сила тока I = 0 ${uI} и мощность P = 0 ${uP} — электрическая цепь не замкнута.\n\n` +
      `Как ты думаешь, что покажет амперметр, если замкнуть ключ при текущем сопротивлении ${resistance} ${uR}?`
    );
  }

  if (payload.endpointType === 'analyze' && payload.action === 'review_conclusion') {
    const len = payload.conclusion.length;
    if (locale === 'en') {
      if (len < 25) {
        return 'Your conclusion is a bit too brief. Try explicitly stating how current I relates to both voltage U and resistance R, and back it up with at least one recorded reading.';
      }
      return (
        "Solid foundation for a conclusion! Check whether you mentioned both relationships in Ohm's Law (I = U / R): direct proportionality to voltage and inverse proportionality to resistance. " +
        `At your current settings (${voltage} ${uV}, ${resistance} ${uR}), the meter reads ${current} ${uI}.`
      );
    }
    if (locale === 'kk') {
      if (len < 25) {
        return 'Қорытындың әзірге тым қысқа. Ток күші I-дің кернеу U мен кедергі R-ге қалай тәуелді екенін нақты жазып, кем дегенде бір сандық өлшеумен дәлелдеп көр.';
      }
      return (
        'Қорытындыға жақсы негіз бар! Ом заңындағы (I = U / R) екі байланыс та — кернеуге тура пропорционалдық және кедергіге кері пропорционалдық — қамтылғанын тексер. ' +
        `Қазіргі параметрлерде (${voltage} ${uV}, ${resistance} ${uR}) құрал ${current} ${uI} көрсетіп тұр.`
      );
    }
    if (len < 25) {
      return 'Твой вывод пока слишком краткий. Попробуй явно указать, как именно связаны сила тока I, напряжение U и сопротивление R, и подтверди это хотя бы одним числовым замером.';
    }
    return (
      'Хорошая основа для вывода! Проверь, отражены ли в нём оба фактора закона Ома (I = U / R): прямая пропорциональность напряжению и обратная — сопротивлению. ' +
      `На твоих текущих параметрах (${voltage} ${uV}, ${resistance} ${uR}) прибор показывает ${current} ${uI}.`
    );
  }

  if (payload.endpointType === 'analyze') {
    const count = measurements.length;
    if (locale === 'en') {
      const hypNote = payload.hypothesisChoice ? `You chose the hypothesis: "${payload.hypothesisChoice}". ` : '';
      return (
        `${hypNote}Recorded measurements: ${count}. Currently at U = ${voltage} ${uV} and R = ${resistance} ${uR}, the current is I = ${current} ${uI} (power P = ${power} ${uP}).\n\n` +
        'Compare two measurements with different resistance at the same voltage: by what factor did R change, and by what factor did I change?'
      );
    }
    if (locale === 'kk') {
      const hypNote = payload.hypothesisChoice ? `Сен «${payload.hypothesisChoice}» болжамын таңдадың. ` : '';
      return (
        `${hypNote}Тіркелген өлшеулер саны: ${count}. Қазір U = ${voltage} ${uV} және R = ${resistance} ${uR} кезінде ток күші I = ${current} ${uI} (қуат P = ${power} ${uP}).\n\n` +
        'Бірдей кернеудегі әртүрлі кедергілі екі өлшеуді салыстыр: R неше есе өзгерді және ток күші I неше есе өзгерді?'
      );
    }
    const hypNote = payload.hypothesisChoice ? `Ты выдвинул(а) гипотезу: «${payload.hypothesisChoice}». ` : '';
    return (
      `${hypNote}В журнале зафиксировано измерений: ${count}. Сейчас при U = ${voltage} ${uV} и R = ${resistance} ${uR} сила тока составляет I = ${current} ${uI} (мощность ${power} ${uP}).\n\n` +
      'Сравни два замера с разным сопротивлением при одном и том же напряжении: во сколько раз изменилось R и во сколько раз изменился ток I?'
    );
  }

  if (payload.action === 'explain_graph') {
    if (locale === 'en') {
      return (
        `The chart plots Ohm's Law I = U / R around your current operating point (${voltage} ${uV}, ${resistance} ${uR}, I = ${current} ${uI}). ` +
        'A linear I(U) slope indicates constant resistance, whereas the hyperbolic I(R) curve shows current halving whenever R doubles.\n\n' +
        'What current will you get if you exactly double the voltage while keeping the resistor unchanged?'
      );
    }
    if (locale === 'kk') {
      return (
        `График қазіргі қондырғы үшін (${voltage} ${uV}, ${resistance} ${uR}, I = ${current} ${uI}) Ом заңы I = U / R бойынша тәуелділікті көрсетеді. ` +
        'Сызықтық I(U) тәуелділігі кедергінің тұрақтылығын білдіреді, ал гиперболалық I(R) қисығы R екі есе артқанда токтың екі есе кемитінін көрсетеді.\n\n' +
        'Резисторды өзгертпей, кернеуді дәл 2 есе арттырсаң, ток күші қандай мәнге тең болады?'
      );
    }
    return (
      `График показывает функциональную зависимость по закону Ома I = U / R для текущей установки (${voltage} ${uV}, ${resistance} ${uR}, I = ${current} ${uI}). ` +
      'Линейный рост I(U) означает постоянство сопротивления, а гиперболическая кривая I(R) показывает, что при удвоении R ток падает вдвое.\n\n' +
      'Какое значение тока получится, если увеличить напряжение ровно в 2 раза, не меняя резистор?'
    );
  }

  if (payload.mode === 'free' && (payload.action === 'explain_current_state' || payload.endpointType === 'explain')) {
    if (locale === 'en') {
      return (
        `The circuit is closed: the source applies ${voltage} ${uV} across a ${resistance} ${uR} resistor. By Ohm's Law I = U / R, the ammeter reads ${current} ${uI} and thermal power is P = U · I = ${power} ${uP}.\n\n` +
        'Try doubling the resistance and watch the ammeter needle: does the new current match your prediction?'
      );
    }
    if (locale === 'kk') {
      return (
        `Тізбек тұйықталған: ток көзі ${resistance} ${uR} резисторға ${voltage} ${uV} кернеу береді. Ом заңы I = U / R бойынша амперметр ${current} ${uI} ток күшін, ал жылулық қуат P = U · I = ${power} ${uP} мәнін көрсетеді.\n\n` +
        'Кедергіні екі есе арттырып көр де, амперметр тіліне қара: жаңа ток сенің болжамыңмен сәйкес келе ме?'
      );
    }
    return (
      `Цепь замкнута: источник подаёт напряжение ${voltage} ${uV} на резистор ${resistance} ${uR}. По закону Ома I = U / R амперметр фиксирует силу тока ${current} ${uI}, а выделяемая тепловая мощность равна P = U · I = ${power} ${uP}.\n\n` +
      'Попробуй увеличить сопротивление вдвое и посмотри на стрелку амперметра: совпадёт ли новый ток с твоим прогнозом?'
    );
  }

  const msg = payload.message.toLowerCase();
  if (
    msg.includes('увелич') ||
    msg.includes('меньш') ||
    msg.includes('уменьш') ||
    msg.includes('increas') ||
    msg.includes('decreas') ||
    msg.includes('double') ||
    msg.includes('арт') ||
    msg.includes('кем') ||
    msg.includes('азай')
  ) {
    if (locale === 'en') {
      return (
        `Great, let's test your reasoning using I = U / R. Currently voltage is ${voltage} ${uV}, resistance is ${resistance} ${uR}, and current is ${current} ${uI}.\n\n` +
        'If the numerator U stays constant while the denominator R increases, which way does the fraction U / R change?'
      );
    }
    if (locale === 'kk') {
      return (
        `Тамаша, ойыңды I = U / R формуласымен тексерейік. Қазір кернеу ${voltage} ${uV}, кедергі ${resistance} ${uR}, ток ${current} ${uI}.\n\n` +
        'Егер алымы U өзгермей, бөлімі R артса, U / R бөлшегі қай бағытта өзгереді?'
      );
    }
    return (
      `Отлично, давай проверим твоё рассуждение на формуле I = U / R. Сейчас напряжение ${voltage} ${uV}, сопротивление ${resistance} ${uR}, ток равен ${current} ${uI}.\n\n` +
      'Если числитель U не менять, а знаменатель R увеличить, в какую сторону изменится дробь U / R?'
    );
  }

  if (locale === 'en') {
    return (
      `Current setup: U = ${voltage} ${uV}, R = ${resistance} ${uR}, current I = ${current} ${uI}, power P = ${power} ${uP}.\n\n` +
      'Which parameter would you like to adjust next — voltage or resistance — and what outcome do you expect?'
    );
  }
  if (locale === 'kk') {
    return (
      `Қазіргі стенд: U = ${voltage} ${uV}, R = ${resistance} ${uR}, ток I = ${current} ${uI}, қуат P = ${power} ${uP}.\n\n` +
      'Келесі қадамда қай параметрді өзгерткің келеді — кернеуді ме, әлде кедергіні ме — және қандай нәтиже күтесің?'
    );
  }
  return (
    `Сейчас на стенде: U = ${voltage} ${uV}, R = ${resistance} ${uR}, ток I = ${current} ${uI}, мощность P = ${power} ${uP}.\n\n` +
    'Какой параметр ты хочешь изменить следующим шагом — напряжение или сопротивление — и какой результат ожидаешь увидеть?'
  );
}

function buildFreeFallDemo(payload, locale) {
  const { parameters, results, measurements, units = {} } = payload.verifiedContext;
  const { height, gravity } = parameters;
  const { totalTime, impactVelocity } = results;
  const uH = units.height || (locale === 'en' ? 'm' : 'м');
  const uG = units.gravity || (locale === 'en' ? 'm/s²' : 'м/с²');
  const uT = units.totalTime || (locale === 'en' ? 's' : 'с');
  const uV = units.impactVelocity || (locale === 'en' ? 'm/s' : 'м/с');

  if (payload.endpointType === 'analyze' && payload.action === 'review_conclusion') {
    if (locale === 'en') {
      return (
        `You drafted a conclusion for a drop from ${height} ${uH} at g = ${gravity} ${uG} (t = ${totalTime} ${uT}, v = ${impactVelocity} ${uV}). ` +
        'Make sure you note that velocity grows linearly (v = g·t) while distance grows quadratically (s = g·t² / 2), so quadrupling the height only doubles the fall time.'
      );
    }
    if (locale === 'kk') {
      return (
        `Сен h = ${height} ${uH} биіктіктен g = ${gravity} ${uG} үдеумен құлау бойынша қорытынды жаздың (t = ${totalTime} ${uT}, v_соқ = ${impactVelocity} ${uV}). ` +
        'Жылдамдықтың сызықтық (v = g·t), ал жолдың квадраттық (s = g·t² / 2) өсетінін, сондықтан биіктік 4 есе артқанда уақыт тек 2 есе артатынын атап өттің бе?'
      );
    }
    return (
      `Ты сформулировал(а) вывод для падения с высоты ${height} ${uH} при g = ${gravity} ${uG} (t = ${totalTime} ${uT}, v_уд = ${impactVelocity} ${uV}). ` +
      'Проверь, упомянуто ли в выводе, что скорость растёт линейно (v = g·t), а путь — квадратично (s = g·t² / 2), поэтому при увеличении высоты в 4 раза время растёт только в 2 раза.'
    );
  }

  if (payload.endpointType === 'analyze') {
    if (locale === 'en') {
      return (
        `Recorded drops: ${measurements.length}. For h = ${height} ${uH} and g = ${gravity} ${uG}, fall time is ${totalTime} ${uT} and impact speed is ${impactVelocity} ${uV}.\n\n` +
        'Look at the stroboscopic markers of the falling object: why does the spacing between equal time intervals keep growing?'
      );
    }
    if (locale === 'kk') {
      return (
        `Тіркелген іске қосулар: ${measurements.length}. h = ${height} ${uH} және g = ${gravity} ${uG} үшін есептік түсу уақыты ${totalTime} ${uT}, жерге соғылу жылдамдығы ${impactVelocity} ${uV}.\n\n` +
        'Дененің стробоскопиялық белгілеріне қара: неліктен тең уақыт аралықтарындағы көрші белгілер арасындағы қашықтық барған сайын өсіп отырады?'
      );
    }
    return (
      `Зафиксировано запусков: ${measurements.length}. Для h = ${height} ${uH} и g = ${gravity} ${uG} расчётное время падения составляет ${totalTime} ${uT}, а скорость у земли — ${impactVelocity} ${uV}.\n\n` +
      'Посмотри на стробоскопические отметки положения тела: почему расстояние между соседними отметками за равные интервалы времени увеличивается?'
    );
  }

  if (payload.mode === 'free' && (payload.action === 'explain_current_state' || payload.endpointType === 'explain')) {
    if (locale === 'en') {
      return (
        `The object falls from height ${height} ${uH} at gravitational acceleration g = ${gravity} ${uG} without air drag. Total fall time is t = √(2h / g) = ${totalTime} ${uT}, reaching impact speed ${impactVelocity} ${uV}.\n\n` +
        `If you run this same drop on the Moon (g = 1.62 ${uG}), roughly how many times longer would the fall take?`
      );
    }
    if (locale === 'kk') {
      return (
        `Дене ауа кедергісінсіз h = ${height} ${uH} биіктіктен g = ${gravity} ${uG} еркін түсу үдеуімен құлайды. Толық түсу уақыты t = √(2h / g) = ${totalTime} ${uT}, жерге жеткендегі жылдамдық ${impactVelocity} ${uV}.\n\n` +
        `Осы тәжірибені Айда (g = 1.62 ${uG}) қайталасақ, түсу уақыты шамамен неше есе артады?`
      );
    }
    return (
      `Тело падает с высоты ${height} ${uH} при ускорении свободного падения g = ${gravity} ${uG} без сопротивления воздуха. Полное время падения равно t = √(2h / g) = ${totalTime} ${uT}, а скорость в момент касания достигает ${impactVelocity} ${uV}.\n\n` +
      `Если перенести этот же опыт на Луну (g = 1.62 ${uG}), во сколько примерно раз увеличится время падения?`
    );
  }

  if (locale === 'en') {
    return (
      `Current setup: height ${height} ${uH}, g = ${gravity} ${uG}, fall time ${totalTime} ${uT}, impact velocity ${impactVelocity} ${uV}.\n\n` +
      'How does the slope of the v(t) graph change if you select a planet with larger g?'
    );
  }
  if (locale === 'kk') {
    return (
      `Қазіргі қондырғы: биіктік ${height} ${uH}, үдеу g = ${gravity} ${uG}, түсу уақыты ${totalTime} ${uT}, соғылу жылдамдығы ${impactVelocity} ${uV}.\n\n` +
      'Егер g мәні үлкенірек ғаламшарды таңдасақ, v(t) жылдамдық графигінің көлбеулігі қалай өзгереді?'
    );
  }
  return (
    `Текущая установка: высота ${height} ${uH}, ускорение g = ${gravity} ${uG}, время до земли ${totalTime} ${uT}, скорость удара ${impactVelocity} ${uV}.\n\n` +
    'Как изменится наклон графика скорости v(t), если выбрать планету с большим значением g?'
  );
}

function buildProjectileDemo(payload, locale) {
  const { parameters, results, measurements, units = {} } = payload.verifiedContext;
  const { velocity, angle, gravity } = parameters;
  const { range, maxHeight, flightTime, vx, vy0 } = results;
  const uV = units.velocity || (locale === 'en' ? 'm/s' : 'м/с');
  const uM = units.range || (locale === 'en' ? 'm' : 'м');
  const uT = units.flightTime || (locale === 'en' ? 's' : 'с');
  const uG = units.gravity || (locale === 'en' ? 'm/s²' : 'м/с²');

  if (payload.endpointType === 'analyze' && payload.action === 'review_conclusion') {
    if (locale === 'en') {
      return (
        `Reviewing your conclusion: at v₀ = ${velocity} ${uV} and α = ${angle}°, range is ${range} ${uM} and peak height is ${maxHeight} ${uM}. ` +
        'Verify that your conclusion explains why 45° maximizes L = v₀²·sin(2α)/g and why complementary angles α and (90° − α) share the same range.'
      );
    }
    if (locale === 'kk') {
      return (
        `Қорытынды логикасын тексерейік: v₀ = ${velocity} ${uV} және α = ${angle}° кезінде қашықтық ${range} ${uM}, ең жоғарғы биіктік ${maxHeight} ${uM} болды. ` +
        'Қорытындыда неліктен 45° бұрышы L = v₀²·sin(2α)/g максимумын беретіні және α мен (90° − α) бұрыштары бірдей қашықтық беретіні түсіндірілгенін тексер.'
      );
    }
    return (
      `Проверяем логику вывода: при v₀ = ${velocity} ${uV} и α = ${angle}° дальность составила ${range} ${uM}, высота — ${maxHeight} ${uM}. ` +
      'Убедись, что в заключении объяснено, почему именно 45° даёт максимум L = v₀²·sin(2α)/g и почему углы α и (90° − α) дают одинаковую дальность.'
    );
  }

  if (payload.endpointType === 'analyze') {
    if (locale === 'en') {
      return (
        `Recorded launches: ${measurements.length}. Current launch: v₀ = ${velocity} ${uV}, α = ${angle}°, range L = ${range} ${uM}, height H = ${maxHeight} ${uM}, flight time T = ${flightTime} ${uT}.\n\n` +
        'After comparing 30°, 45°, and 60°, what pattern do you notice between the 30° and 60° trajectories?'
      );
    }
    if (locale === 'kk') {
      return (
        `Жазылған іске қосулар: ${measurements.length}. Қазіргі лақтыру: v₀ = ${velocity} ${uV}, α = ${angle}°, қашықтық L = ${range} ${uM}, биіктік H = ${maxHeight} ${uM}, ұшу уақыты T = ${flightTime} ${uT}.\n\n` +
        '30°, 45° және 60° бұрыштарын салыстырып, 30° пен 60° жұбы үшін қандай ортақ заңдылық байқадың?'
      );
    }
    return (
      `У тебя записано запусков: ${measurements.length}. Текущий запуск: v₀ = ${velocity} ${uV}, α = ${angle}°, дальность L = ${range} ${uM}, высота H = ${maxHeight} ${uM}, время полёта T = ${flightTime} ${uT}.\n\n` +
      'Сравнив углы 30°, 45° и 60°, какое общее правило для пары углов 30° и 60° ты замечаешь?'
    );
  }

  if (payload.mode === 'free' && (payload.action === 'explain_current_state' || payload.endpointType === 'explain')) {
    if (locale === 'en') {
      return (
        `Initial velocity ${velocity} ${uV} at angle ${angle}° splits into a constant horizontal component vx = ${vx} ${uV} and vertical component vy₀ = ${vy0} ${uV}. The projectile reaches ${maxHeight} ${uM} and lands ${range} ${uM} away after ${flightTime} ${uT}.\n\n` +
        'What is the vertical velocity vy at the highest point of the trajectory?'
      );
    }
    if (locale === 'kk') {
      return (
        `Бастапқы жылдамдық ${velocity} ${uV} (${angle}° бұрышпен) тұрақты көлденең vx = ${vx} ${uV} және тік vy₀ = ${vy0} ${uV} құраушыларға жіктеледі. Дене ${maxHeight} ${uM} биіктікке көтеріліп, ${flightTime} ${uT} өткенде ${range} ${uM} қашықтыққа түседі.\n\n` +
        'Траекторияның ең жоғарғы нүктесінде тік жылдамдық vy неге тең?'
      );
    }
    return (
      `Начальная скорость ${velocity} ${uV} под углом ${angle}° раскладывается на горизонтальную составляющую vx = ${vx} ${uV} (она постоянна) и вертикальную vy₀ = ${vy0} ${uV}. Тело поднимается на высоту ${maxHeight} ${uM} и приземляется на расстоянии ${range} ${uM} через ${flightTime} ${uT}.\n\n` +
      'Как ты думаешь, чему равна вертикальная скорость vy в самой верхней точке траектории?'
    );
  }

  if (locale === 'en') {
    return (
      `Launch parameters: v₀ = ${velocity} ${uV}, angle α = ${angle}°, g = ${gravity} ${uG} → range ${range} ${uM}, height ${maxHeight} ${uM}.\n\n` +
      'Try comparing two complementary angles adding up to 90° (such as 30° and 60°): what stays the same and what changes?'
    );
  }
  if (locale === 'kk') {
    return (
      `Лақтыру параметрлері: v₀ = ${velocity} ${uV}, бұрыш α = ${angle}°, g = ${gravity} ${uG} → қашықтық ${range} ${uM}, биіктік ${maxHeight} ${uM}.\n\n` +
      'Қосындысы 90° болатын екі бұрышты (мысалы, 30° және 60°) салыстырып көр: не бірдей қалады, ал не өзгереді?'
    );
  }
  return (
    `Параметры броска: v₀ = ${velocity} ${uV}, угол α = ${angle}°, g = ${gravity} ${uG} → дальность ${range} ${uM}, высота ${maxHeight} ${uM}.\n\n` +
    'Попробуй сравнить два дополнительных угла, сумма которых равна 90° (например, 30° и 60°): что останется одинаковым, а что изменится?'
  );
}

function buildRefractionDemo(payload, locale) {
  const { parameters, results, measurements } = payload.verifiedContext;
  const { incidentAngle, n1, n2 } = parameters;
  const { refractedAngle, criticalAngle, isTotalInternalReflection } = results;

  if (payload.endpointType === 'analyze' && payload.action === 'review_conclusion') {
    if (locale === 'en') {
      return (
        `Nice work on the conclusion! At n₁ = ${n1}, n₂ = ${n2}, and θ₁ = ${incidentAngle}° ` +
        (isTotalInternalReflection
          ? `total internal reflection occurs (critical angle ${criticalAngle}°). `
          : `the refracted angle is ${refractedAngle}°. `) +
        'Check whether both required conditions for TIR are stated: n₁ > n₂ and θ₁ ≥ θ_c.'
      );
    }
    if (locale === 'kk') {
      return (
        `Қорытынды бойынша жақсы жұмыс! n₁ = ${n1}, n₂ = ${n2} және θ₁ = ${incidentAngle}° кезінде ` +
        (isTotalInternalReflection
          ? `толық ішкі шағылу байқалады (шекті бұрыш ${criticalAngle}°). `
          : `сыну бұрышы ${refractedAngle}° болады. `) +
        'Толық ішкі шағылудың екі міндетті шарты да көрсетілгенін тексер: n₁ > n₂ және θ₁ ≥ θ_кр.'
      );
    }
    return (
      `Хорошая работа над выводом! При n₁ = ${n1}, n₂ = ${n2} и θ₁ = ${incidentAngle}° ` +
      (isTotalInternalReflection
        ? `наблюдается полное внутреннее отражение (критический угол ${criticalAngle}°). `
        : `угол преломления составляет ${refractedAngle}°. `) +
      'Проверь, указаны ли оба обязательных условия ПВО: n₁ > n₂ и θ₁ ≥ θ_кр.'
    );
  }

  if (payload.endpointType === 'analyze') {
    if (locale === 'en') {
      return (
        `Measurements recorded: ${measurements.length}. Now n₁ = ${n1} → n₂ = ${n2}, incident angle θ₁ = ${incidentAngle}°, ` +
        (isTotalInternalReflection
          ? `no refracted ray exists — total internal reflection occurred (θ_c = ${criticalAngle}°).`
          : `refracted angle θ₂ = ${refractedAngle}°.`) +
        '\n\nWhy does a ray entering glass (1.50) from air (1.00) bend toward the normal rather than away from it?'
      );
    }
    if (locale === 'kk') {
      return (
        `Журналдағы өлшеулер: ${measurements.length}. Қазір n₁ = ${n1} → n₂ = ${n2}, түсу бұрышы θ₁ = ${incidentAngle}°, ` +
        (isTotalInternalReflection
          ? `сынған сәуле жоқ — толық ішкі шағылу іске қосылды (θ_кр = ${criticalAngle}°).`
          : `сыну бұрышы θ₂ = ${refractedAngle}°.`) +
        '\n\nНеліктен ауадан (1.00) шыныға (1.50) өткенде сәуле нормальдан алыстамай, керісінше оған жақындайды?'
      );
    }
    return (
      `Замеров в журнале: ${measurements.length}. Сейчас n₁ = ${n1} → n₂ = ${n2}, угол падения θ₁ = ${incidentAngle}°, ` +
      (isTotalInternalReflection
        ? `преломлённый луч отсутствует — сработало полное внутреннее отражение (θ_кр = ${criticalAngle}°).`
        : `угол преломления θ₂ = ${refractedAngle}°.`) +
      '\n\nПочему при переходе из воздуха (1.00) в стекло (1.50) луч приближается к нормали, а не удаляется от неё?'
    );
  }

  if (payload.mode === 'free' && (payload.action === 'explain_current_state' || payload.endpointType === 'explain')) {
    if (isTotalInternalReflection) {
      if (locale === 'en') {
        return (
          `Light travels from a denser medium (n₁ = ${n1}) into a less dense medium (n₂ = ${n2}) at ${incidentAngle}°, exceeding the critical angle θ_c = ${criticalAngle}°. Snell's law yields sin(θ₂) > 1, so no refracted ray exits and all light reflects back.\n\n` +
          'Where in modern technology (e.g. internet cables or medicine) is total internal reflection used?'
        );
      }
      if (locale === 'kk') {
        return (
          `Сәуле оптикалық тығызырақ ортадан (n₁ = ${n1}) тығыздығы аз ортаға (n₂ = ${n2}) ${incidentAngle}° бұрышпен өтеді, бұл шекті бұрыштан θ_кр = ${criticalAngle}° үлкен. Снеллиус теңдеуі sin(θ₂) > 1 береді, сондықтан сынған сәуле шықпай, толық шағылады.\n\n` +
          'Қазіргі техникада (мысалы, интернет желілерінде немесе медицинада) толық ішкі шағылу эффектісі қайда қолданылады?'
        );
      }
      return (
        `Луч идёт из более плотной среды (n₁ = ${n1}) в менее плотную (n₂ = ${n2}) под углом ${incidentAngle}°, что превышает критический угол θ_кр = ${criticalAngle}°. Уравнение Снеллиуса даёт sin(θ₂) > 1, поэтому преломлённый луч не может выйти во вторую среду и вся энергия отражается обратно.\n\n` +
        'Где в современной технике (например, в интернете или медицине) используют эффект полного внутреннего отражения?'
      );
    }

    if (locale === 'en') {
      return (
        `By Snell's Law n₁·sin(θ₁) = n₂·sin(θ₂), passing from n₁ = ${n1} to n₂ = ${n2} at ${incidentAngle}° produces a refracted angle of ${refractedAngle}° and a reflected angle of ${incidentAngle}°.\n\n` +
        'What happens to θ₂ if you swap the media (making n₁ > n₂) and gradually increase the incident angle?'
      );
    }
    if (locale === 'kk') {
      return (
        `Снеллиус заңы n₁·sin(θ₁) = n₂·sin(θ₂) бойынша n₁ = ${n1} ортасынан n₂ = ${n2} ортасына ${incidentAngle}° бұрышпен өткенде сәуле ${refractedAngle}° бұрышпен сынады. Шағылған сәуле әрдайым ${incidentAngle}° бұрышпен кетеді.\n\n` +
        'Егер орталардың орнын ауыстырып (n₁ > n₂ етіп), түсу бұрышын біртіндеп арттырсақ, θ₂ бұрышымен не болады?'
      );
    }
    return (
      `По закону Снеллиуса n₁·sin(θ₁) = n₂·sin(θ₂) при переходе из среды n₁ = ${n1} в среду n₂ = ${n2} под углом ${incidentAngle}° луч преломляется под углом ${refractedAngle}°. Отражённый луч всегда уходит под тем же углом ${incidentAngle}°.\n\n` +
      'Что произойдёт с углом θ₂, если поменять среды местами (сделать n₁ > n₂) и постепенно увеличивать угол падения?'
    );
  }

  if (locale === 'en') {
    return (
      `Optical boundary: n₁ = ${n1}, n₂ = ${n2}, incident angle ${incidentAngle}°` +
      (isTotalInternalReflection ? ` (total internal reflection, θ_c = ${criticalAngle}°).` : `, refracted angle ${refractedAngle}°.`) +
      '\n\nUnder what relation between n₁ and n₂ does the refracted angle become larger than the incident angle?'
    );
  }
  if (locale === 'kk') {
    return (
      `Оптикалық шекара: n₁ = ${n1}, n₂ = ${n2}, түсу бұрышы ${incidentAngle}°` +
      (isTotalInternalReflection ? ` (толық ішкі шағылу, θ_кр = ${criticalAngle}°).` : `, сыну бұрышы ${refractedAngle}°.`) +
      '\n\nn₁ мен n₂ қандай қатынасында сыну бұрышы түсу бұрышынан үлкен болады?'
    );
  }
  return (
    `Оптическая граница: n₁ = ${n1}, n₂ = ${n2}, угол падения ${incidentAngle}°` +
    (isTotalInternalReflection ? ` (полное внутреннее отражение, θ_кр = ${criticalAngle}°).` : `, угол преломления ${refractedAngle}°.`) +
    '\n\nПри каком соотношении n₁ и n₂ угол преломления становится больше угла падения?'
  );
}

function buildSeriesParallelDemo(payload, locale) {
  const { parameters, results, measurements, units = {} } = payload.verifiedContext;
  const { circuitType, voltage, r1, r2, circuitClosed } = parameters;
  const { rTotal, iTotal, i1, i2 } = results;
  const uV = units.voltage || (locale === 'en' ? 'V' : 'В');
  const uR = units.rTotal || (locale === 'en' ? 'Ω' : 'Ом');
  const uI = units.iTotal || (locale === 'en' ? 'A' : 'А');

  if (locale === 'en') {
    const scheme = circuitType === 'parallel' ? 'parallel' : 'series';
    if (!circuitClosed) {
      return `The switch is open, so at U = ${voltage} ${uV} total current I_total = 0 ${uI}. Close the switch to examine the ${scheme} circuit for R₁ = ${r1} ${uR} and R₂ = ${r2} ${uR}.`;
    }
    if (payload.endpointType === 'analyze' && payload.action === 'review_conclusion') {
      return (
        `You tested R₁ = ${r1} ${uR} and R₂ = ${r2} ${uR} (${scheme} topology: R_total = ${rTotal} ${uR}, I_total = ${iTotal} ${uI}). ` +
        'Make sure your conclusion explains why adding a parallel branch lowers R_total below each individual resistor and increases source current.'
      );
    }
    if (payload.endpointType === 'analyze') {
      return (
        `Measurements recorded: ${measurements.length}. In the ${scheme} circuit, R_total = ${rTotal} ${uR}, total current I_total = ${iTotal} ${uI} (I₁ = ${i1} ${uI}, I₂ = ${i2} ${uI}).\n\n` +
        'Compare the total current for identical R₁ and R₂ in series vs parallel: why is the parallel current higher?'
      );
    }
    if (payload.mode === 'free' || payload.endpointType === 'explain') {
      return (
        `Built a ${scheme} circuit with R₁ = ${r1} ${uR} and R₂ = ${r2} ${uR} at U = ${voltage} ${uV}. Equivalent resistance is R_total = ${rTotal} ${uR}, giving I_total = ${iTotal} ${uI} (branches I₁ = ${i1} ${uI}, I₂ = ${i2} ${uI}).\n\n` +
        'What will happen to total current if you switch to the opposite topology without changing the resistors?'
      );
    }
    return `Current (${scheme} circuit): R_total = ${rTotal} ${uR}, I_total = ${iTotal} ${uI}. Which quantity stays identical across both resistors in this topology — current or voltage?`;
  }

  if (locale === 'kk') {
    const scheme = circuitType === 'parallel' ? 'параллель' : 'тізбектей';
    if (!circuitClosed) {
      return `Тізбек кілті ашық тұр, сондықтан U = ${voltage} ${uV} кезінде жалпы ток I_жалпы = 0 ${uI}. R₁ = ${r1} ${uR} және R₂ = ${r2} ${uR} үшін ${scheme} сұлбасын салыстыруға кілтті тұйықта.`;
    }
    if (payload.endpointType === 'analyze' && payload.action === 'review_conclusion') {
      return (
        `Сен R₁ = ${r1} ${uR} және R₂ = ${r2} ${uR} қосылысын тексердің (${scheme} сұлба: R_жалпы = ${rTotal} ${uR}, I_жалпы = ${iTotal} ${uI}). ` +
        'Қорытындыда неліктен параллель тармақ қосу R_жалпы мәнін әр резистордан төмендетіп, көзден шығатын токты арттыратыны түсіндірілгенін тексер.'
      );
    }
    if (payload.endpointType === 'analyze') {
      return (
        `Жиналған өлшеулер: ${measurements.length}. Қазіргі сұлбада (${scheme}) R_жалпы = ${rTotal} ${uR}, жалпы ток I_жалпы = ${iTotal} ${uI} (I₁ = ${i1} ${uI}, I₂ = ${i2} ${uI}).\n\n` +
        'Бірдей R₁ және R₂ үшін тізбектей мен параллель қосудағы жалпы токты салыстыр: неліктен параллель қосқанда ток көбірек?'
      );
    }
    if (payload.mode === 'free' || payload.endpointType === 'explain') {
      return (
        `U = ${voltage} ${uV} кернеуде R₁ = ${r1} ${uR} және R₂ = ${r2} ${uR} резисторларынан ${scheme} тізбек жиналды. Эквивалентті кедергі R_жалпы = ${rTotal} ${uR}, сондықтан жалпы ток I_жалпы = ${iTotal} ${uI} (тармақтарда I₁ = ${i1} ${uI}, I₂ = ${i2} ${uI}).\n\n` +
        'Резисторларды өзгертпей, сұлбаны басқа қосу түріне ауыстырсаң, жалпы ток қалай өзгереді?'
      );
    }
    return `Қазір (${scheme} сұлба): R_жалпы = ${rTotal} ${uR}, I_жалпы = ${iTotal} ${uI}. Осы сұлбада екі резисторда да қай шама бірдей қалады — ток па, әлде кернеу ме?`;
  }

  const schemeName = circuitType === 'parallel' ? 'параллельная' : 'последовательная';
  if (!circuitClosed) {
    return `Ключ в цепи разомкнут, поэтому при U = ${voltage} ${uV} общий ток I_общ = 0 ${uI}. Замкни ключ, чтобы сравнить ${schemeName} схему для R₁ = ${r1} ${uR} и R₂ = ${r2} ${uR}.`;
  }
  if (payload.endpointType === 'analyze' && payload.action === 'review_conclusion') {
    return (
      `Ты проверил(а) соединение R₁ = ${r1} ${uR} и R₂ = ${r2} ${uR} (${schemeName} схема: R_общ = ${rTotal} ${uR}, I_общ = ${iTotal} ${uI}). ` +
      'Убедись, что в выводе объяснено, почему параллельное добавление ветви снижает R_общ ниже каждого из резисторов и увеличивает ток от источника.'
    );
  }
  if (payload.endpointType === 'analyze') {
    return (
      `Собрано замеров: ${measurements.length}. В текущей схеме (${schemeName}) R_общ = ${rTotal} ${uR}, общий ток I_общ = ${iTotal} ${uI} (I₁ = ${i1} ${uI}, I₂ = ${i2} ${uI}).\n\n` +
      'Сравни общий ток для одинаковых R₁ и R₂ в последовательном и параллельном включении: почему при параллельном подключении ток больше?'
    );
  }
  if (payload.mode === 'free' || payload.endpointType === 'explain') {
    return (
      `Собрана ${schemeName} цепь из R₁ = ${r1} ${uR} и R₂ = ${r2} ${uR} при U = ${voltage} ${uV}. Эквивалентное сопротивление равно R_общ = ${rTotal} ${uR}, поэтому общий ток составляет I_общ = ${iTotal} ${uI} (в ветвях I₁ = ${i1} ${uI}, I₂ = ${i2} ${uI}).\n\n` +
      'Что произойдёт с общим током, если переключить схему на другой тип соединения, не меняя резисторы?'
    );
  }
  return `Сейчас (${schemeName} схема): R_общ = ${rTotal} ${uR}, I_общ = ${iTotal} ${uI}. Какая величина остаётся одинаковой на обоих резисторах в этой топологии — ток или напряжение?`;
}

function buildNewtonDemo(payload, locale) {
  const { parameters, results, measurements, units = {} } = payload.verifiedContext;
  const { mass, appliedForce, frictionForce } = parameters;
  const { netForce, acceleration, isMoving } = results;
  const uM = units.mass || (locale === 'en' ? 'kg' : 'кг');
  const uF = units.netForce || (locale === 'en' ? 'N' : 'Н');
  const uA = units.acceleration || (locale === 'en' ? 'm/s²' : 'м/с²');

  if (payload.endpointType === 'analyze' && payload.action === 'review_conclusion') {
    if (locale === 'en') {
      return (
        `For m = ${mass} ${uM}, F_applied = ${appliedForce} ${uF}, and F_friction = ${frictionForce} ${uF}, net force is F_net = ${netForce} ${uF} and acceleration a = ${acceleration} ${uA}. ` +
        'Verify that your conclusion states both direct proportionality of a to F_net and inverse proportionality to mass m.'
      );
    }
    if (locale === 'kk') {
      return (
        `m = ${mass} ${uM}, F_тарту = ${appliedForce} ${uF} және F_үйк = ${frictionForce} ${uF} үшін теңәсерлі күш F_тең = ${netForce} ${uF}, үдеу a = ${acceleration} ${uA}. ` +
        'Қорытындыда a-ның F_тең-ге тура тәуелділігі және масса m-ге кері тәуелділігі көрсетілгенін тексер.'
      );
    }
    return (
      `Для m = ${mass} ${uM}, F_тяги = ${appliedForce} ${uF} и F_тр = ${frictionForce} ${uF} равнодействующая F_рез = ${netForce} ${uF}, ускорение a = ${acceleration} ${uA}. ` +
      'Проверь, указана ли в выводе прямая зависимость a от F_рез и обратная зависимость от массы m.'
    );
  }

  if (payload.endpointType === 'analyze') {
    if (locale === 'en') {
      return (
        `Recorded measurements: ${measurements.length}. Currently F_net = ${netForce} ${uF} accelerates the ${mass} ${uM} cart at a = ${acceleration} ${uA}.\n\n` +
        'If you double the cart mass while keeping F_net identical, how and why does its acceleration change?'
      );
    }
    if (locale === 'kk') {
      return (
        `Журналдағы өлшеулер: ${measurements.length}. Қазір F_тең = ${netForce} ${uF} массасы ${mass} ${uM} арбашаға a = ${acceleration} ${uA} үдеу береді.\n\n` +
        'Сол F_тең кезінде арбаша массасын екі есе арттырсақ, оның үдеуі қалай және неліктен өзгереді?'
      );
    }
    return (
      `В журнале замеров: ${measurements.length}. Сейчас F_рез = ${netForce} ${uF} даёт тележке массой ${mass} ${uM} ускорение a = ${acceleration} ${uA}.\n\n` +
      'Если при той же F_рез удвоить массу тележки, как и почему изменится её ускорение?'
    );
  }

  if (!isMoving) {
    if (locale === 'en') {
      return (
        `Applied force F_applied = ${appliedForce} ${uF} does not exceed friction F_friction = ${frictionForce} ${uF}, so F_net = 0 ${uF} and a = 0 ${uA} — the cart stays at rest.\n\n` +
        'What minimum applied force is needed before the cart begins to accelerate?'
      );
    }
    if (locale === 'kk') {
      return (
        `Тарту күші F_тарту = ${appliedForce} ${uF} үйкеліс күшінен F_үйк = ${frictionForce} ${uF} аспайды, сондықтан теңәсерлі күш F_тең = 0 ${uF} және үдеу a = 0 ${uA} — арбаша тыныштықта тұр.\n\n` +
        'Арбаша үдей бастауы үшін ең кемі қандай тарту күшін беру керек?'
      );
    }
    return (
      `Тяга F_тяги = ${appliedForce} ${uF} не превышает силу трения F_тр = ${frictionForce} ${uF}, поэтому равнодействующая F_рез = 0 ${uF} и ускорение a = 0 ${uA} — тележка покоится.\n\n` +
      'Какое минимальное значение силы тяги нужно задать, чтобы тележка начала ускоряться?'
    );
  }

  if (payload.mode === 'free' || payload.endpointType === 'explain') {
    if (locale === 'en') {
      return (
        `A cart of mass ${mass} ${uM} experiences ${appliedForce} ${uF} driving force and ${frictionForce} ${uF} opposing friction. The net force F_net = ${netForce} ${uF} produces acceleration a = F_net / m = ${acceleration} ${uA}.\n\n` +
        'What happens to the acceleration if you double the mass while keeping both forces fixed?'
      );
    }
    if (locale === 'kk') {
      return (
        `Массасы ${mass} ${uM} арбашаға ${appliedForce} ${uF} тарту күші мен қарсы бағытталған ${frictionForce} ${uF} үйкеліс күші әсер етеді. Теңәсерлі күш F_тең = ${netForce} ${uF} оған a = F_тең / m = ${acceleration} ${uA} үдеу береді.\n\n` +
        'Сол күштер сақталғанда арбаша массасын екі есе арттырсақ, үдеу қалай өзгереді?'
      );
    }
    return (
      `На тележку массой ${mass} ${uM} действует сила тяги ${appliedForce} ${uF} и встречная сила трения ${frictionForce} ${uF}. Равнодействующая F_рез = ${netForce} ${uF} сообщает ей ускорение a = F_рез / m = ${acceleration} ${uA}.\n\n` +
      'Что произойдёт с ускорением, если увеличить массу тележки вдвое при тех же силах?'
    );
  }

  if (locale === 'en') {
    return `Setup: m = ${mass} ${uM}, F_net = ${netForce} ${uF}, a = ${acceleration} ${uA}. How does the slope of the a(F) curve change when you increase mass m?`;
  }
  if (locale === 'kk') {
    return `Стендте: m = ${mass} ${uM}, F_тең = ${netForce} ${uF}, a = ${acceleration} ${uA}. Масса m-ді арттырсақ, a(F) графигінің көлбеулігі қалай өзгереді?`;
  }
  return `На стенде: m = ${mass} ${uM}, F_рез = ${netForce} ${uF}, a = ${acceleration} ${uA}. Как изменится наклон графика a(F), если увеличить массу m?`;
}

function buildIdealGasDemo(payload, locale) {
  const { parameters, results, measurements, units = {} } = payload.verifiedContext;
  const { temperature, volume, moles } = parameters;
  const { pressureKpa, pressureAtm } = results;
  const uT = units.temperature || (locale === 'en' ? 'K' : 'К');
  const uV = units.volume || (locale === 'en' ? 'L' : 'л');
  const uN = units.moles || (locale === 'en' ? 'mol' : 'моль');
  const uP = units.pressureKpa || (locale === 'en' ? 'kPa' : 'кПа');
  const uAtm = units.pressureAtm || (locale === 'en' ? 'atm' : 'атм');

  if (payload.endpointType === 'analyze' && payload.action === 'review_conclusion') {
    if (locale === 'en') {
      return (
        `You analyzed the gas state: T = ${temperature} ${uT}, V = ${volume} ${uV}, n = ${moles} ${uN} → p = ${pressureKpa} ${uP}. ` +
        'Make sure your conclusion explains why the product p·V remains constant when T and n are fixed.'
      );
    }
    if (locale === 'kk') {
      return (
        `Сен газ күйін тексердің: T = ${temperature} ${uT}, V = ${volume} ${uV}, n = ${moles} ${uN} → p = ${pressureKpa} ${uP}. ` +
        'Қорытындыда неліктен T тұрақты болғанда p·V көбейтіндісі тұрақты қалатыны көрсетілгенін тексер.'
      );
    }
    return (
      `Ты проверил(а) состояние газа: T = ${temperature} ${uT}, V = ${volume} ${uV}, n = ${moles} ${uN} → p = ${pressureKpa} ${uP}. ` +
      'Убедись, что в заключении отражено, почему при постоянной T произведение p·V остаётся постоянным.'
    );
  }

  if (payload.endpointType === 'analyze') {
    if (locale === 'en') {
      return (
        `Measurements recorded: ${measurements.length}. At V = ${volume} ${uV} and T = ${temperature} ${uT}, the pressure gauge reads ${pressureKpa} ${uP} (${pressureAtm} ${uAtm}).\n\n` +
        'Multiply pressure p by volume V for two measurements taken at the same temperature — what do you notice?'
      );
    }
    if (locale === 'kk') {
      return (
        `Журналдағы өлшеулер: ${measurements.length}. Қазір V = ${volume} ${uV} және T = ${temperature} ${uT} кезінде манометр ${pressureKpa} ${uP} (${pressureAtm} ${uAtm}) көрсетеді.\n\n` +
        'Бірдей температурадағы екі өлшеу үшін p қысымын V көлеміне көбейт — не байқадың?'
      );
    }
    return (
      `В журнале замеров: ${measurements.length}. Сейчас при V = ${volume} ${uV} и T = ${temperature} ${uT} манометр показывает ${pressureKpa} ${uP} (${pressureAtm} ${uAtm}).\n\n` +
      'Умножь давление p на объём V для двух замеров при одинаковой температуре — что ты замечаешь?'
    );
  }

  if (payload.mode === 'free' || payload.endpointType === 'explain') {
    if (locale === 'en') {
      return (
        `The cylinder holds ${moles} ${uN} of gas in ${volume} ${uV} at absolute temperature ${temperature} ${uT}. By the Ideal Gas Law p = nRT/V, pressure equals ${pressureKpa} ${uP} (${pressureAtm} ${uAtm}).\n\n` +
        'If you compress the piston to half the volume at constant temperature, how does the collision frequency against the walls change?'
      );
    }
    if (locale === 'kk') {
      return (
        `Көлемі ${volume} ${uV} цилиндрде T = ${temperature} ${uT} абсолют температурада ${moles} ${uN} газ бар. Менделеев–Клапейрон теңдеуі p = nRT/V бойынша қысым ${pressureKpa} ${uP} (${pressureAtm} ${uAtm}) болады.\n\n` +
        'Тұрақты температурада поршеньді көлемнің жартысына дейін сықсақ, молекулалардың қабырғаға соғылу жиілігі қалай өзгереді?'
      );
    }
    return (
      `В цилиндре объёмом ${volume} ${uV} находится ${moles} ${uN} газа при абсолютной температуре ${temperature} ${uT}. По уравнению Менделеева–Клапейрона p = nRT/V давление равно ${pressureKpa} ${uP} (${pressureAtm} ${uAtm}).\n\n` +
      'Если сжать поршень до половины объёма при неизменной температуре, как изменится частота ударов молекул о стенки?'
    );
  }

  if (locale === 'en') {
    return `Current state: T = ${temperature} ${uT}, V = ${volume} ${uV}, p = ${pressureKpa} ${uP}. Which gas law (Boyle–Mariotte or Charles) would you like to test next?`;
  }
  if (locale === 'kk') {
    return `Қазір: T = ${temperature} ${uT}, V = ${volume} ${uV}, p = ${pressureKpa} ${uP}. Келесі қадамда қай заңды (Бойль–Мариотт немесе Шарль) тексергің келеді?`;
  }
  return `Сейчас: T = ${temperature} ${uT}, V = ${volume} ${uV}, p = ${pressureKpa} ${uP}. Какой закон (Бойля–Мариотта или Шарля) ты хочешь проверить следующим шагом?`;
}

function buildWaveDemo(payload, locale) {
  const { parameters, results, measurements, units = {} } = payload.verifiedContext;
  const { amplitude, wavelength, phaseShift } = parameters;
  const { resultantAmplitude, waveSpeed } = results;
  const uA = units.amplitude || (locale === 'en' ? 'cm' : 'см');
  const uW = units.wavelength || (locale === 'en' ? 'm' : 'м');
  const uV = units.waveSpeed || (locale === 'en' ? 'm/s' : 'м/с');

  if (payload.endpointType === 'analyze' && payload.action === 'review_conclusion') {
    if (locale === 'en') {
      return (
        `For A = ${amplitude} ${uA} and phase shift Δφ = ${phaseShift}°, resultant amplitude is A_res = ${resultantAmplitude} ${uA}. ` +
        'Check that your conclusion states the conditions for constructive (Δφ = 0°, 360°) and destructive (Δφ = 180°) interference.'
      );
    }
    if (locale === 'kk') {
      return (
        `A = ${amplitude} ${uA} және фазалық ығысу Δφ = ${phaseShift}° үшін қорытқы амплитуда A_қор = ${resultantAmplitude} ${uA} алынды. ` +
        'Қорытындыда күшею (Δφ = 0°, 360°) және толық сөну (Δφ = 180°) шарттары көрсетілгенін тексер.'
      );
    }
    return (
      `Для A = ${amplitude} ${uA} и сдвига фаз Δφ = ${phaseShift}° получена амплитуда A_рез = ${resultantAmplitude} ${uA}. ` +
      'Проверь, указаны ли в выводе условия усиления (Δφ = 0°, 360°) и полного гашения (Δφ = 180°).'
    );
  }

  if (payload.endpointType === 'analyze') {
    if (locale === 'en') {
      return (
        `Recorded measurements: ${measurements.length}. At Δφ = ${phaseShift}°, resultant amplitude A_res = ${resultantAmplitude} ${uA} (wave speed v = ${waveSpeed} ${uV}).\n\n` +
        'Why does the combined wave become a flat line at Δφ = 180° even though both individual waves keep oscillating?'
      );
    }
    if (locale === 'kk') {
      return (
        `Тіркелген өлшеулер: ${measurements.length}. Δφ = ${phaseShift}° кезінде қорытқы амплитуда A_қор = ${resultantAmplitude} ${uA} (толқын жылдамдығы v = ${waveSpeed} ${uV}).\n\n` +
        'Неліктен Δφ = 180° кезінде екі толқын да тербелісін жалғастыра бергенімен, қосынды қисық түзу сызыққа айналады?'
      );
    }
    return (
      `Зафиксировано замеров: ${measurements.length}. При Δφ = ${phaseShift}° результирующая амплитуда A_рез = ${resultantAmplitude} ${uA} (скорость волн v = ${waveSpeed} ${uV}).\n\n` +
      'Почему при Δφ = 180° суммарная кривая превращается в прямую линию, хотя обе волны продолжают колебаться?'
    );
  }

  if (payload.mode === 'free' || payload.endpointType === 'explain') {
    if (locale === 'en') {
      return (
        `Two waves of amplitude ${amplitude} ${uA} and wavelength ${wavelength} ${uW} propagate at v = λ·f = ${waveSpeed} ${uV} with phase difference Δφ = ${phaseShift}°. Their superposition gives resultant amplitude A_res = ${resultantAmplitude} ${uA}.\n\n` +
        'At what phase shift Δφ do the crests of one wave align exactly with the troughs of the other?'
      );
    }
    if (locale === 'kk') {
      return (
        `Амплитудасы ${amplitude} ${uA} және толқын ұзындығы ${wavelength} ${uW} екі толқын Δφ = ${phaseShift}° фазалық ығысумен v = λ·f = ${waveSpeed} ${uV} жылдамдықпен таралады. Олардың суперпозициясы A_қор = ${resultantAmplitude} ${uA} береді.\n\n` +
        'Қандай фазалық ығысу Δφ мәнінде бір толқынның өркеші екіншісінің ойысымен дәл сәйкес келеді?'
      );
    }
    return (
      `Две волны с амплитудой ${amplitude} ${uA} и длиной волны ${wavelength} ${uW} распространяются со скоростью v = λ·f = ${waveSpeed} ${uV} со сдвигом фаз Δφ = ${phaseShift}°. Их суперпозиция даёт амплитуду A_рез = ${resultantAmplitude} ${uA}.\n\n` +
      'При каком значении сдвига фаз Δφ гребни одной волны точно совпадут со впадинами другой?'
    );
  }

  if (locale === 'en') {
    return `Oscilloscope: A = ${amplitude} ${uA}, Δφ = ${phaseShift}°, A_res = ${resultantAmplitude} ${uA}. Try setting Δφ = 180° and observe the result!`;
  }
  if (locale === 'kk') {
    return `Осциллограф: A = ${amplitude} ${uA}, Δφ = ${phaseShift}°, A_қор = ${resultantAmplitude} ${uA}. Δφ = 180° қойып, нәтижесін тексеріп көр!`;
  }
  return `Осциллограф: A = ${amplitude} ${uA}, Δφ = ${phaseShift}°, A_рез = ${resultantAmplitude} ${uA}. Попробуй установить Δφ = 180° и проверь результат!`;
}

function buildWhatNextSuggestion(payload, locale) {
  const { experimentId, verifiedContext } = payload;
  const { parameters, results, measurements, units = {} } = verifiedContext;
  const count = measurements.length;

  if (locale === 'en') {
    const uV = units.voltage || 'V';
    const uR = units.resistance || 'Ω';
    const uI = units.current || units.iTotal || 'A';
    const uM = units.height || units.range || 'm';
    const uG = units.gravity || 'm/s²';
    const uS = units.totalTime || 's';
    const uKg = units.mass || 'kg';
    const uN = units.netForce || 'N';
    const uA = units.acceleration || 'm/s²';
    const uL = units.volume || 'L';
    const uK = units.temperature || 'K';
    const uKpa = units.pressureKpa || 'kPa';
    const uCm = units.resultantAmplitude || 'cm';

    switch (experimentId) {
      case 'ohms-law':
        return !parameters.circuitClosed
          ? '1) Close the circuit switch so current flows. 2) Record a measurement at this U, then double resistance R and compare the current.'
          : `Current is I = ${results.current} ${uI} at U = ${parameters.voltage} ${uV} and R = ${parameters.resistance} ${uR} (recorded: ${count}). Next step: keep voltage constant, double R, and record a second run to test inverse proportionality.`;
      case 'free-fall':
        return `Currently h = ${parameters.height} ${uM}, g = ${parameters.gravity} ${uG}, fall time t = ${results.totalTime} ${uS} (recorded: ${count}). Next step: quadruple the height (or switch gravity to the Moon g = 1.62 ${uG}) and check how the fall time scales.`;
      case 'projectile-motion':
        return `Current launch: α = ${parameters.angle}°, range L = ${results.range} ${uM} (recorded: ${count}). Next step: keep v₀ fixed, test the complementary angle ${90 - parameters.angle}° (or 45°), and compare the range.`;
      case 'refraction':
        return parameters.n1 <= parameters.n2
          ? `Light currently enters a denser medium (n₁ = ${parameters.n1} → n₂ = ${parameters.n2}), so TIR cannot occur. Next step: set n₁ = 1.50 (glass), n₂ = 1.00 (air), and find the incident angle θ₁ where the refracted ray disappears.`
          : `Currently n₁ > n₂ (θ_c = ${results.criticalAngle}°), recorded: ${count}. Test angles just below and above the critical angle (e.g. 40° and 45°) to observe total internal reflection.`;
      case 'series-parallel':
        return `Current circuit: ${parameters.circuitType} (R_total = ${results.rTotal} ${uR}, recorded: ${count}). Next step: keep R₁ and R₂ the same, switch to the opposite topology, and compare total current I_total.`;
      case 'newtons-second-law':
        return !results.isMoving
          ? `Applied force (${parameters.appliedForce} ${uN}) does not exceed friction (${parameters.frictionForce} ${uN}). Raise F_applied above ${parameters.frictionForce} ${uN}, record a run, then double mass m at the same F_net.`
          : `Currently a = ${results.acceleration} ${uA} at m = ${parameters.mass} ${uKg} and F_net = ${results.netForce} ${uN} (recorded: ${count}). Next step: keep forces constant, double the mass, and observe the change in acceleration.`;
      case 'ideal-gas':
        return `Currently V = ${parameters.volume} ${uL}, T = ${parameters.temperature} ${uK}, pressure = ${results.pressureKpa} ${uKpa} (recorded: ${count}). Next step: select the "Halve Volume" preset (11.2 L) at the same T = 300 K, or raise T to 600 K at the same volume.`;
      case 'wave-interference':
        return `Currently Δφ = ${parameters.phaseShift}°, A_res = ${results.resultantAmplitude} ${uCm} (recorded: ${count}). Next step: compare phase shifts 0°, 90°, and 180° to see the transition from constructive to destructive interference.`;
      default:
        return 'Change exactly one independent parameter, record a new measurement, and compare the readings.';
    }
  }

  if (locale === 'kk') {
    const uV = units.voltage || 'В';
    const uR = units.resistance || 'Ом';
    const uI = units.current || units.iTotal || 'А';
    const uM = units.height || units.range || 'м';
    const uG = units.gravity || 'м/с²';
    const uS = units.totalTime || 'с';
    const uKg = units.mass || 'кг';
    const uN = units.netForce || 'Н';
    const uA = units.acceleration || 'м/с²';
    const uL = units.volume || 'л';
    const uK = units.temperature || 'К';
    const uKpa = units.pressureKpa || 'кПа';
    const uCm = units.resultantAmplitude || 'см';

    switch (experimentId) {
      case 'ohms-law':
        return !parameters.circuitClosed
          ? '1) Ток жүруі үшін тізбек кілтін тұйықта. 2) Осы U кезінде өлшеуді тіркеп, кедергі R-ді екі есе арттырып токты салыстыр.'
          : `Қазір U = ${parameters.voltage} ${uV} және R = ${parameters.resistance} ${uR} кезінде I = ${results.current} ${uI} (өлшеулер: ${count}). Келесі қадам: кернеуді өзгертпей, R-ді дәл 2 есе өзгертіп, кері пропорционалдықты тексеру үшін екінші өлшеуді тірке.`;
      case 'free-fall':
        return `Қазір h = ${parameters.height} ${uM}, g = ${parameters.gravity} ${uG}, түсу уақыты t = ${results.totalTime} ${uS} (өлшеулер: ${count}). Келесі қадам: биіктікті дәл 4 есе арттырып (немесе Ай гравитациясын g = 1.62 ${uG} таңдап), уақыттың неше есе өзгеретінін тексер.`;
      case 'projectile-motion':
        return `Қазіргі лақтыру: α = ${parameters.angle}°, қашықтық L = ${results.range} ${uM} (өлшеулер: ${count}). Келесі қадам: сол v₀ жылдамдықта ${90 - parameters.angle}° қосымша бұрышты (немесе 45°-ты) тексеріп, ұшу қашықтығын салыстыр.`;
      case 'refraction':
        return parameters.n1 <= parameters.n2
          ? `Қазір сәуле тығыздығы аз ортадан тығызырақ ортаға өтеді (n₁ = ${parameters.n1} → n₂ = ${parameters.n2}), сондықтан толық ішкі шағылу мүмкін емес. Келесі қадам: n₁ = 1.50 (шыны), n₂ = 1.00 (ауа) қойып, сынған сәуле жоғалатын θ₁ бұрышын тап.`
          : `Қазір n₁ > n₂ (θ_кр = ${results.criticalAngle}°), өлшеулер: ${count}. Толық ішкі шағылуға өтуді көру үшін шекті бұрыштың екі жағындағы бұрыштарды (мысалы, 40° және 45°) тексер.`;
      case 'series-parallel':
        return `Қазіргі сұлба: ${parameters.circuitType === 'parallel' ? 'параллель' : 'тізбектей'} (R_жалпы = ${results.rTotal} ${uR}, өлшеулер: ${count}). Келесі қадам: сол R₁ мен R₂ сақтай отырып, сұлбаны қарама-қарсы қосу түріне ауыстырып, жалпы токты салыстыр.`;
      case 'newtons-second-law':
        return !results.isMoving
          ? `Қазір тарту күші (${parameters.appliedForce} ${uN}) үйкелістен (${parameters.frictionForce} ${uN}) аспайды. F_тарту мәнін ${parameters.frictionForce} ${uN}-нан жоғарылатып өлшеуді тірке, сосын сол F_тең кезінде масса m-ді екі есе арттыр.`
          : `Қазір m = ${parameters.mass} ${uKg} және F_тең = ${results.netForce} ${uN} кезінде a = ${results.acceleration} ${uA} (өлшеулер: ${count}). Келесі қадам: күштерді тұрақты сақтап, массаны екі есе арттырып, үдеу өзгерісін тексер.`;
      case 'ideal-gas':
        return `Қазір V = ${parameters.volume} ${uL}, T = ${parameters.temperature} ${uK}, қысым = ${results.pressureKpa} ${uKpa} (өлшеулер: ${count}). Келесі қадам: сол T = 300 К кезінде «Екі есе сығу» (11.2 л) пресетін таңда немесе бұрынғы көлемде T-ны 600 К дейін арттыр.`;
      case 'wave-interference':
        return `Қазір Δφ = ${parameters.phaseShift}°, A_қор = ${results.resultantAmplitude} ${uCm} (өлшеулер: ${count}). Келесі қадам: күшею интерференциясынан сөнуге өтуді көру үшін 0°, 90° және 180° фазалық ығысуларын салыстыр.`;
      default:
        return 'Тек бір тәуелсіз параметрді өзгерт, жаңа өлшеуді тірке және алдыңғы көрсеткіштермен салыстыр.';
    }
  }

  switch (experimentId) {
    case 'ohms-law':
      return !parameters.circuitClosed
        ? '1) Замкни ключ цепи, чтобы пошёл ток. 2) Зафиксируй замер при текущем U, затем удвой сопротивление R и сравни силу тока.'
        : `Сейчас I = ${results.current} А при U = ${parameters.voltage} В и R = ${parameters.resistance} Ом (замеров: ${count}). Следующий шаг: оставь напряжение неизменным и измени R ровно вдвое, затем зафиксируй второй замер для проверки обратной пропорциональности.`;
    case 'free-fall':
      return `Сейчас h = ${parameters.height} м, g = ${parameters.gravity} м/с², время падения t = ${results.totalTime} с (замеров: ${count}). Следующий шаг: увеличь высоту ровно в 4 раза (или переключи гравитацию на Луну g = 1.62 м/с²) и проверь, во сколько раз изменится время.`;
    case 'projectile-motion':
      return `Текущий запуск: α = ${parameters.angle}°, дальность L = ${results.range} м (замеров: ${count}). Следующий шаг: при той же скорости v₀ проверь дополнительный угол ${90 - parameters.angle}° (или 45°) и сравни дальность полёта.`;
    case 'refraction':
      return parameters.n1 <= parameters.n2
        ? `Сейчас луч идёт из менее плотной среды в более плотную (n₁ = ${parameters.n1} → n₂ = ${parameters.n2}), поэтому ПВО невозможно. Следующий шаг: задай n₁ = 1.50 (стекло), n₂ = 1.00 (воздух) и найди угол падения θ₁, при котором преломлённый луч исчезнет.`
        : `Сейчас n₁ > n₂ (θ_кр = ${results.criticalAngle}°), замеров: ${count}. Проверь углы по обе стороны от критического (например, 40° и 45°), чтобы увидеть переход к полному внутреннему отражению.`;
    case 'series-parallel':
      return `Сейчас схема: ${parameters.circuitType === 'parallel' ? 'параллельная' : 'последовательная'} (R_общ = ${results.rTotal} Ом, замеров: ${count}). Следующий шаг: сохрани те же R₁ и R₂, переключи тип соединения на противоположный и сравни общий ток I_общ.`;
    case 'newtons-second-law':
      return !results.isMoving
        ? `Сейчас тяга (${parameters.appliedForce} Н) не превышает трение (${parameters.frictionForce} Н). Увеличь F_тяги выше ${parameters.frictionForce} Н, зафиксируй замер, а затем удвой массу m при той же F_рез.`
        : `Сейчас a = ${results.acceleration} м/с² при m = ${parameters.mass} кг и F_рез = ${results.netForce} Н (замеров: ${count}). Следующий шаг: сохрани силы постоянными, увеличь массу вдвое и проверь изменение ускорения.`;
    case 'ideal-gas':
      return `Сейчас V = ${parameters.volume} л, T = ${parameters.temperature} К, давление = ${results.pressureKpa} кПа (замеров: ${count}). Следующий шаг: выбери пресет «Сжатие вдвое» (11.2 л) при той же T = 300 К или увеличь T до 600 К при прежнем объёме.`;
    case 'wave-interference':
      return `Сейчас Δφ = ${parameters.phaseShift}°, A_рез = ${results.resultantAmplitude} см (замеров: ${count}). Следующий шаг: сравни фазовые сдвиги 0°, 90° и 180°, чтобы увидеть переход от конструктивной интерференции к деструктивной.`;
    default:
      return 'Измени ровно один независимый параметр, зафиксируй новый замер и сравни показания с предыдущим.';
  }
}

export function generateDemoMentorReply(payload) {
  const locale = normalizeLocale(payload?.locale);

  if (payload.isInjectionAttempt) {
    return INJECTION_DEFLECTION[locale] || INJECTION_DEFLECTION.ru;
  }

  if (payload.action === 'what_next') {
    return buildWhatNextSuggestion(payload, locale);
  }

  switch (payload.experimentId) {
    case 'ohms-law':
      return buildOhmsDemo(payload, locale);
    case 'free-fall':
      return buildFreeFallDemo(payload, locale);
    case 'projectile-motion':
      return buildProjectileDemo(payload, locale);
    case 'refraction':
      return buildRefractionDemo(payload, locale);
    case 'series-parallel':
      return buildSeriesParallelDemo(payload, locale);
    case 'newtons-second-law':
      return buildNewtonDemo(payload, locale);
    case 'ideal-gas':
      return buildIdealGasDemo(payload, locale);
    case 'wave-interference':
      return buildWaveDemo(payload, locale);
    default:
      return DEFAULT_FALLBACK_MSG[locale] || DEFAULT_FALLBACK_MSG.ru;
  }
}
