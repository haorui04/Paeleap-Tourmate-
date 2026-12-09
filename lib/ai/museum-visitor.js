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

export function museumVisitorReply(message, language = 'en') {
  const zh = language === 'zh';
  const otherVisitor = /\b(?:another|other|a different) visitors?\b|\bsomeone else[’']s\b|(?:别的|其他|別的)游客|别人的|別人的/iu;
  const chatHistory = /\b(?:chats?|conversations?|chat history|message history|saved messages)\b|聊天|对话|對話|消息记录|消息記錄/iu;
  if (otherVisitor.test(message) && chatHistory.test(message)) {
    return zh ? '公共导览无法向你显示其他游客的私人聊天记录。'
      : 'The public guide cannot show you another visitor’s private chat history.';
  }
  if (/\b(?:step[- ]free|wheelchairs?|elevators?|accessible (?:route|access|entrance)|accessibility)\b|轮椅|輪椅|无障碍|無障礙|电梯|電梯/iu.test(message)) {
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
