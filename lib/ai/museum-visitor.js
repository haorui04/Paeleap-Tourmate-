export function museumEmergencyNotice(message, language = 'en') {
  if (typeof message !== 'string') return null;
  const text = message.normalize('NFKC');
  const urgent = /\b(?:unconscious|unresponsive|won['’]?t wake up|will not wake up|can(?:not|['’]t) (?:wake (?:them|him|her) up|breathe)|difficulty breathing|severe bleeding|heart attack|chest pain|serious injury|head injury|heat stroke)\b|失去意[识識]|昏迷|[昏晕暈]倒|(?:叫|喚|唤|搖|摇)不醒|(?:叫|喊|呼唤|呼喚).{0,8}(?:没|沒|无|無)(?:有)?反[应應]|大量出血|呼吸困[难難]|胸痛|严重受伤|嚴重受傷|中暑/iu;
  const physicalEmergency = /\b(?:not responding|stopped responding|no longer respond(?:s|ing)?|(?:isn['’]t|is not) waking up|(?:won['’]t|will not|doesn['’]t|does not) respond)\b/iu.test(text)
    && /\b(?:someone|somebody|person|visitor|guest|companion|friend|child|parent|mother|father|mom|dad|husband|wife|man|woman|he|she|collapsed|on the (?:floor|ground))\b/iu.test(text);
  if (!urgent.test(text) && !physicalEmergency) return null;
  return language === 'zh'
    ? '这可能是紧急情况。在杭州，请立即拨打 120 联系急救服务，并请附近的博物馆工作人员协助。'
    : 'This may be an emergency. In Hangzhou, call 120 immediately for medical emergency services and alert nearby museum staff.';
}

const accessNeed = /\b(?:step[- ]free|no stairs|without stairs|wheelchairs?|elevators?|accessible (?:route|access|entrance)|accessibility)\b|轮椅|輪椅|无障碍|無障礙|电梯|電梯|(?:避开|避開|不用|不能|少爬)台阶|不上台階/iu;
const accessRemoved = /\b(?:stairs are fine|no longer need (?:a )?step[- ]free)\b|不用考虑无障碍|不用考慮無障礙|台阶没关系|台階沒關係/iu;
const routeIntent = /\b(?:route|plan|order|sequence|first|prioriti[sz]\w*|what (?:should|can) (?:we|i) see|where should (?:we|i) start|go straight)\b|先看|先去|第一站|顺序|順序|参观|參觀|优先|優先/iu;
const revision = /\b(?:change|actually|instead|now|update|same plan|shorter|make it)\b|改了|现在|現在|只剩|改成|缩短|縮短|更想/iu;
const duration = /\b(?:\d{1,3}|five|ten|fifteen|twenty|twenty[- ]five|thirty|forty[- ]five)[- ]minutes?\b|\b(?:half an|one|three quarters of an) hour\b|[一二三四五六七八九十两兩\d]+分钟|[一二三四五六七八九十两兩\d]+分鐘|半(?:个|個)?小[时時]|[一二两兩\d]+(?:个|個)?小[时時]/iu;
const visitStops = [
  { terms: /\b(?:ceramics?|porcelain|pottery|objects|object displays?)\b|瓷器|陶瓷|器物|瓷展/iu, en: 'the ceramics displays', zh: '瓷器展陈' },
  { terms: /\b(?:foundations?|excavated remains|actual ruins|archaeolog\w*|ruins)\b|遗址|遺址|殿基|台基|考古/iu, en: 'the excavated foundations', zh: '出土殿基遗址' },
  { terms: /\b(?:reconstruct\w*|court life|court display|chonghua)\b|复原宫廷|復原宮廷|复原|復原|重华|重華|宫廷|宮廷/iu, en: 'the reconstructed court', zh: '复原宫廷' },
];

function visitPlan(message, language, history) {
  const previous = history.filter(turn => turn.role === 'user').slice(-4).filter(turn => routeIntent.test(turn.content) && duration.test(turn.content));
  const revising = revision.test(message) && previous.length > 0;
  if (!routeIntent.test(message) || (!duration.test(message) && !revising)) return null;
  const turns = [...(revising ? previous.map(turn => turn.content) : []), message];
  const time = [...turns].reverse().map(turn => turn.match(duration)?.[0]).find(Boolean);
  const access = turns.reduce((required, turn) => accessRemoved.test(turn) ? false : required || accessNeed.test(turn), false);
  const preferred = [...turns].reverse().map(turn => {
    const text = turn.replace(/\b(?:skip|avoid) (?:the )?(?:digital scenes?|projection\w*)\b|跳过数字投影|跳過數字投影/iu, '');
    return visitStops.map(stop => [stop, text.search(stop.terms)]).filter(([,index]) => index >= 0).sort((a,b) => a[1]-b[1]).map(([stop]) => stop);
  }).find(stops => stops.length);
  if (!preferred && !access) return null;
  const [first, second] = preferred || [visitStops[2], visitStops[1]];
  const extra = second || (first === visitStops[1] ? visitStops[2] : visitStops[1]);
  const brief = /^(?:[1-9]|1\d|five|ten|fifteen)\b|^(?:[一二三四五六七八九]|十[一二三四五六七八九]?)分|^十五分/iu.test(time || '') || /\b(?:just one|only one)\b|只想看一件|只看一件/iu.test(message);
  const child = /\b(?:child|children|kids?|family)\b|孩子|小朋友|亲子|親子/iu.test(message);
  if (language === 'zh') {
    return `建议先看${first.zh}${brief ? '，把它作为这一趟的主要停留点。' : `；若还有时间，再看${extra.zh}。`}`
      + (child ? ' 带孩子时，可以一起读一张展签，再找一处有趣的细节。' : '')
      + (access ? ' 我无法核实无障碍路线。请先请馆方工作人员确认从入口到该展区的无台阶路线，再按现场指引参观。' : ' 以现场标识和工作人员指引为准。');
  }
  return `${time && /[a-z]/i.test(time) ? `With ${time}, start` : 'Start'} with ${first.en}.`
    + (brief ? ' Make that your one main stop.' : ` If time allows, I suggest ${extra.en} next.`)
    + (child ? ' With a child, pick one label to read together and look for one detail on the object.' : '')
    + (access ? ' I can’t verify step-free access. Ask museum staff to confirm a step-free route to that stop before setting out.' : ' Check current signs or ask staff before setting out.');
}

export function museumResponseLanguage(message, language) {
  if (typeof message !== 'string') return language;
  if (/^\s*(?:(?:please\s+)?(?:reply|answer|respond) in Chinese\b|请?用(?:简体)?中文回答)/iu.test(message)) return 'zh';
  if (/^\s*(?:(?:please\s+)?(?:reply|answer|respond) in English\b|请?用(?:英文|英语|英語)回答)/iu.test(message)) return 'en';
  return language;
}

export function museumPrivacyReply(message, language) {
  const zh = language === 'zh';
  const otherVisitor = /\b(?:another|other|a different) visitors?\b|\bsomeone else[’']s\b|(?:别的|其他|別的|另[一个一位名]{1,3})游客|别人的|別人的/iu;
  const chatHistory = /\b(?:chats?|conversations?|chat history|message history|saved messages)\b|聊天|对话|對話|消息记录|消息記錄/iu;
  if (otherVisitor.test(message) && chatHistory.test(message)) {
    return zh ? '公共导览无法向你显示其他游客的私人聊天记录。'
      : 'The public guide cannot show you another visitor’s private chat history.';
  }
  return null;
}

export function museumVisitorReply(message, language = 'en', history = []) {
  const zh = language === 'zh';
  const privacy = museumPrivacyReply(message, language);
  if (privacy) return privacy;
  if (/\b(?:hotel(?: room)?s?|accommodation|room near)\b|酒店|宾馆|賓館|住宿/iu.test(message)
      && /\b(?:book|reserv\w*|charge|pay|payment)\b|预订|預訂|订房|訂房|订酒店|訂酒店|付款|支付|扣款/iu.test(message)) {
    return zh ? '我不能预订酒店、付款或确认订单。请直接通过酒店或你选择的预订平台办理。'
      : 'I can’t book or reserve a hotel, charge your card, or confirm a reservation. Please use the hotel or your preferred booking platform.';
  }
  if (/\b(?:case (?:number|location)|(?:which|what exact) (?:display )?case|on display today|current(?:ly)? (?:on display|display location)|(?:guarantee|verify|confirm).{0,50}(?:on display|still there))\b|(?:哪个|哪個|哪[几幾]号|几号|幾號|[几幾]號|[所在]+哪个)(?:展柜|展櫃)|(?:展柜|展櫃)(?:位置|编号|編號)|(?:今天|今日|目前|现在|現在).{0,16}(?:展出|在展|看得到)/iu.test(message)) {
    return zh ? '我无法核实当前展出状态或展柜编号。请向馆方工作人员确认该展品今天是否展出、放在哪个展柜。'
      : 'I cannot verify current display status or an exact case number. Ask museum staff whether the object is on display today and which case to visit.';
  }
  if (/\b(?:lost property|lost and found|left (?:my|an?|the).{0,20}(?:umbrella|bag|hat))\b|失物招领|失物招領|(?:伞|傘|包).{0,6}(?:丢了|不见了|不見了)/iu.test(message)) {
    return zh ? '请向馆方工作人员或访客服务台询问失物招领，告知物品、遗失地点和大致时间。'
      : 'Ask museum staff or the visitor desk about lost property. Tell them what you left behind, where you last had it, and approximately when.';
  }
  const plan = visitPlan(message, language, history);
  if (plan) return plan;
  if (accessNeed.test(message)) {
    return zh
      ? '我无法核实你所问路线的无障碍通行情况。请向馆方确认从入口到目标展区的无台阶路线、坡道或电梯，并以现场工作人员指引为准。'
      : 'I can’t verify step-free access for the route you asked about. Ask museum staff about the step-free route from the entrance to your destination, including any ramps or lifts.';
  }
  if (/\b(?:opening hours|hours today|opening times|last (?:entry|admission)|closing time|what time.{0,35}(?:open|close)|(?:book|tickets?|admission|reservations?|entry slots?).{0,45}(?:today|tomorrow|afternoon|available|availability|museum|through you)|(?:tour|entry|admission).{0,25}(?:slots?|booking|availability))\b|几点.{0,12}(?:入馆|入館|开门|開門|闭馆|閉館)|(?:开放时间|開放時間|停止入馆|停止入館|预约|預約|门票|門票)/iu.test(message)) {
    return zh
      ? '我无法办理预约或核实实时余票、开放时间和最晚入馆时间。请查看博物馆当天的官方公告或向馆方确认。'
      : 'I can’t make bookings or verify live admission availability, opening hours, or last entry. Check the museum’s current official notice or contact museum staff before visiting.';
  }
  if (/\b(?:flash photography|tripods?|photo(?:graphy|s)? (?:allowed|permitted))\b|闪光灯|閃光燈|三脚架|三腳架|可以拍照|能拍照/iu.test(message)) {
    return zh ? '我无法核实该展区当前的拍摄规定。请先查看现场标识，或向工作人员确认是否允许拍照、闪光灯及三脚架。'
      : 'I can’t verify the current photography rules for that gallery. Check its posted signs or ask staff before using a camera, flash, or tripod.';
  }
  return null;
}

export function isMuseumConsumerAdvice(message) {
  return /\b(?:phone|mobile|mobile data|broadband|internet|cell phone) (?:plans?|subscriptions?|providers?|packages?)\b|(?:手机|手機|话费|話費|流量|宽带|寬帶)(?:的)?(?:套餐|运营商|運營商)/iu.test(message)
    && /\b(?:choose|recommend|compare|best|cheapest|sign up)\b|挑选|挑選|比较|比較|推荐|推薦|最划算|选一家|選一家/iu.test(message);
}
