import { exhibits } from "../museum-guide.js";

const artifactCount = /\b(?:how many|number of|count of|total)\s+(?:(?:museum|catalogued|cataloged|registered|exhibited|displayed)\s+)*(?:artifacts?|artefacts?|objects?|items?|exhibits?|relics?)\b|\b(?:artifact|artefact|object|exhibit|collection)\s+count\b|(?:多少|几件|幾件)\s*(?:件|条|條)?\s*(?:文物|展品|藏品|器物)|(?:文物|展品|藏品|器物)(?:的)?(?:总数|總數|数量|數量|有多少)/i;
const hallCount = /\b(?:how many|number of|count of|total)\s+(?:(?:museum|registered)\s+)*(?:exhibition\s+)?(?:halls?|galleries|areas|zones|rooms)\b|\b(?:hall|gallery)\s+count\b|(?:多少|几|幾)\s*(?:个|個|处|處|座)?\s*展[厅廳区區室]|展[厅廳区區室](?:的)?(?:总数|總數|数量|數量|有多少)/i;
const artifactWord = /\b(?:artifacts?|artefacts?|objects?|items?|exhibits?|relics?|collection)\b|文物|藏品|展品|器物|遗迹|遺跡/i;
const hallWord = /\b(?:halls?|galleries|gallery|exhibition (?:groups?|areas?|zones?|rooms?))\b|展[厅廳区區室]|展馆|展館|那一组|这组|該組|该组|一组登记/i;
const membership = /\b(?:which|what)\b.{0,36}(?:hall|gallery|exhibition (?:group|area|zone|room))|\b(?:where (?:is|are)|belongs? (?:in|to)|specific (?:exhibition )?(?:hall|area|group))\b|哪个展[厅区]|哪個展[廳區]|哪[一個个]*展[厅廳区區]|在哪(?:里|裡)|属于哪个|屬於哪個/i;

const hallAliases = {
  chonghua: ['重华殿复原宫廷', '重華殿復原宮廷', '重华殿', '重華殿', '復原陳設', 'reconstructed court', 'chonghua court'],
  ceramics: ['南宋历史与瓷器', '南宋历史与陶瓷', '南宋歷史與瓷器', '南宋瓷器展区', 'history and ceramics', 'ceramics gallery'],
  ruins: ['宫殿考古与殿基', '宮殿考古與殿基', '宫殿考古与台基', '宮殿考古與台基', 'archaeology and foundations', 'palace foundations gallery'],
  cifu: ['慈福宫与园林', '慈福宮與園林', '慈福宫花园', 'cifu palace and gardens', 'cifu gardens'],
  linan: ['临安考古', '臨安考古', 'linan archaeology', 'archaeology of linan'],
};
const artifactAliases = {
  DS005: ['seven-tube flower vessel', 'seven-tube vessel', 'seven-tube hexagonal flower vessel', '龙泉七管占景盆', '龍泉七管占景盆', '六方七管占景盆', '七管占景盆'],
};

const normalize = value => String(value).normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

function namedIn(text, names) {
  const query = normalize(text);
  return names.some(value => {
    const name = normalize(value);
    return name.length >= 2 && (/\p{Script=Han}/u.test(name)
      ? query.replace(/\s/g, '').includes(name.replace(/\s/g, '')) : ` ${query} `.includes(` ${name} `));
  });
}

function recordIdIn(text, id) {
  const query = String(text).normalize('NFKC').toLowerCase().replace(/[^a-z0-9_-]+/g, ' ');
  return ` ${query} `.includes(` ${id.toLowerCase()} `);
}

export function catalogueContext(halls) {
  return {
    scope: "Live Deshou digital tour catalogue. Includes registered exhibit records, ruins and reconstructions. Thematic assignments do not establish physical display or total museum holdings.",
    totalHalls: halls.length,
    totalArtifacts: halls.reduce((total, hall) => total + hall.artifacts.length, 0),
    halls: halls.map(hall => ({
      id: hall.id, name_en: hall.name_en, name_zh: hall.name_zh, count: hall.artifacts.length,
      artifacts: hall.artifacts.map(({ id, name_en, name_zh, kind, hall_assignment }) =>
        ({ id, name_en, name_zh, kind, hall_assignment }))
    }))
  };
}

export function museumCatalogueReply({ message, history = [], language, halls }) {
  const zh = language === "zh";
  const name = row => row[zh ? "name_zh" : "name_en"];
  const sources = [];
  const answer = reply => ({ reply, status: "allowed", mode: "museum_catalogue", sources });
  const catalogNotice = zh
    ? "以下数字来自当前数字导览目录，包含已录入的器物、遗址和复原展项。"
    : "These figures come from the current digital tour catalogue, which includes registered objects, ruins, and reconstructions.";
  function findHalls(text) {
    const specific = halls.filter(hall => namedIn(text, [
      hall.name_en, hall.name_zh, hall.name_en.split(":").at(-1), hall.name_zh.split("：").at(-1), ...(hallAliases[hall.id] || [])
    ]));
    return specific.length ? specific : halls.filter(hall => namedIn(text, [hall.name_en.split(":")[0], ...(hall.name_zh.includes('：') ? [hall.name_zh.split('：')[0]] : [])]));
  }
  const findArtifacts = text => halls.flatMap(hall => hall.artifacts
    .filter(artifact => recordIdIn(text, artifact.id) || namedIn(text, [artifact.name_en, artifact.name_zh, ...(artifactAliases[artifact.id] || []), ...Object.values(exhibits.find(entry => entry.id === artifact.id)?.name || {})]))
    .map(artifact => ({ hall, artifact })));
  const previousQuestion = [...history].reverse().find(turn => turn.role === "user")?.content || "";
  const matchedHalls = findHalls(message);
  const namedArtifacts = findArtifacts(message);
  const typedId = message.normalize('NFKC').trim().match(/^(?:(?:catalog(?:ue)? (?:id|number)|record id|编号|編號|目录编号|目錄編號)\s*[:：]?\s*)?([a-z]{1,6}\d{1,8})[。?.？]?$/iu)?.[1];
  if (typedId) {
    const match = namedArtifacts.find(({ artifact }) => artifact.id.toLowerCase() === typedId.toLowerCase());
    if (match) {
      const { artifact, hall } = match;
      const description = artifact[zh ? 'description_zh' : 'description_en'];
      return answer([`${name(artifact)} (${artifact.id}) — ${name(hall)}`, description,
        zh ? '以上为数字导览参考资料。请向馆方确认当前展出和实物位置。' : 'This is a digital tour reference. Confirm current display and physical location with museum staff.'].filter(Boolean).join('\n\n'));
    }
    return answer(zh ? '数字导览目录暂未找到该编号。请核对编号或提供完整展签名称。'
      : 'That ID was not found in the digital tour catalogue. Check the ID or share the full label name.');
  }
  const artifactFollowup = /\b(?:it|(?:this|that|the same) (?:same )?(?:artifact|artefact|exhibit|object|one|vessel|vase|piece|ceramic))\b|它|[这這那]件/i.test(message);
  const hallFollowup = /\b(?:this|that|the same) (?:same )?(?:exhibition )?(?:hall|gallery)\b|(?:刚才|剛才)?[这這那](?:个|個)?展[厅廳区區]/i.test(message);
  const countsArtifacts = artifactCount.test(message) || /\b(?:how many|total number of)\b.{0,65}\band\s+(?:artifacts?|exhibits?|records?|objects?)\b/i.test(message);
  const countsHalls = hallCount.test(message);
  const isHall = hallWord.test(message) || matchedHalls.length > 0;
  const isArtifact = artifactWord.test(message);
  const eachHall = /\b(?:each|every|per|by)\s+(?:exhibition )?(?:hall|gallery)|各展[厅廳区區]|每个展|每個展/i.test(message);
  const listHalls = /\b(?:list|name|what are)\b.{0,50}\b(?:halls|galleries|(?:gallery|exhibition) (?:groups|areas))\b|有哪些展[厅廳区區]|列出.*展[厅廳区區]/i.test(message);
  if (countsArtifacts) {
    const matching = matchedHalls.length ? matchedHalls : hallFollowup && !eachHall ? findHalls(previousQuestion) : [];
    const scopeIsWhole = /\b(?:all|across|whole|entire)\b|全部|所有|全馆|全館/i.test(message);
    const combined = /\b(?:both|combined|together)\b|两个|兩個|两组|兩組|合计|合計/i.test(message);
    if (!eachHall && !countsHalls && ((isHall && !matching.length && !scopeIsWhole) || (matching.length > 1 && !combined))) {
      const names = matching.map(name).join(zh ? '、' : ' or ');
      return answer(zh ? `你想查询哪个展厅？${names ? `请选择${names}。` : '请提供目录中的展厅名称。'}`
        : `Which exhibition hall do you mean? ${names ? `Choose ${names}.` : 'Please share its catalogue name.'}`);
    }
    const selected = matching.length && !eachHall ? matching : halls;
    const total = selected.reduce((sum, hall) => sum + hall.artifacts.length, 0);
    const lines = selected.map(hall => `${name(hall)} — ${hall.artifacts.length}`);
    return answer([zh ? `共 ${total} 条展项记录。` : `There are ${total} exhibit records in ${selected === halls ? "the museum tour catalogue" : "the matching hall selection"}.`,
      ...(countsHalls ? [zh ? `数字导览目录共有 ${halls.length} 个展厅。` : `The digital tour catalogue lists ${halls.length} exhibition halls.`] : []),
      ...lines, catalogNotice].join("\n"));
  }
  if (countsHalls || listHalls) {
    return answer([zh ? `数字导览目录共有 ${halls.length} 个展厅。` : `The digital tour catalogue lists ${halls.length} exhibition halls.`,
      ...halls.map(name), catalogNotice].join("\n"));
  }
  const plainLocation = /^\s*(?:where (?:is|are)\b|(?:这件|這件|那件|它).{0,8}在哪(?:里|裡))/iu.test(message);
  if (membership.test(message) && (isHall || (plainLocation && (isArtifact || namedArtifacts.length || artifactFollowup)))) {
    const matches = namedArtifacts.length ? namedArtifacts : artifactFollowup ? findArtifacts(previousQuestion) : [];
    if (!matches.length) return answer(zh ? "请提供展品的完整名称或目录编号，我可以查询它的展厅分组。"
      : "Share the artifact’s full catalogue name or ID and I can check its hall assignment.");
    const lines = matches.map(({ hall, artifact }) => `${name(artifact)} — ${name(hall)}`);
    if (matches.some(({ artifact }) => artifact.hall_assignment !== "verified_display_location")) {
      lines.push(zh ? "此处为数字导览分组，实际陈列位置请向馆方确认。"
        : "These are digital tour assignments. Please confirm physical display locations with the museum.");
    }
    return answer(lines.join("\n"));
  }
  return null;
}



