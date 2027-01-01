/**
 * 문장 → 그 문장에 쓰인 문법의 문법 카드(grammarBook/en.ts, 열쇠 g|…). 사전 주석(dictNotes)이 낱말과 표현을 맡고, 여기는 문장 구조를 맡는다.
 * 모델·서버 없이 글자 모양으로만 찾는다. 확실한 모양만 적는다 — 틀린 카드보다 없는 편이 낫다.
 * 문법 카드가 있는 언어(영어)에서만 나온다. 위에 적힌 것이 먼저(드문 구조 → 흔한 것), 한 문장에 최대 MAX_GRAMMAR.
 */
import { grammarCard, type GrammarCard } from "./grammarBook/en.ts";

export const MAX_GRAMMAR = 3;

const SUBJ = "(?:i|you|we|he|she|they|it|there|this|these|those|the|a|an|my|your|his|her|our|their|its|people|someone|everyone|nobody|no one)";
const WHOM = "(?:me|you|him|her|us|them|it|people|everyone|(?:the|my|your|his|her|our|their|this|that) (?!(?:first|second|last|same|whole|big|little|long|next|only|best|right)\\b)\\w+)";
const IRREGULAR =
  "been|become|begun|bitten|blown|bought|broken|brought|built|caught|chosen|come|cut|dealt|drawn|driven|drunk|eaten|fallen|felt|found|flown|forgotten|frozen|given|grown|heard|held|hidden|hit|kept|known|led|left|lent|lost|made|meant|met|paid|put|read|ridden|risen|run|said|seen|sent|set|shown|shut|slept|sold|spent|spoken|spread|stolen|stood|struck|sung|swum|taken|taught|thought|thrown|told|understood|won|worn|written";
const PP = `(?:${IRREGULAR}|gone|done|had|\\w{2,}ed)`;
/** 수동태로 읽지 않는 -ed(그냥 형용사처럼 쓰는 말). */
const FEELING = "(?:tired|excited|interested|bored|worried|surprised|scared|used|supposed|married|crowded|relaxed|pleased|embarrassed|confused|disappointed|shocked|amazed|annoyed|stressed|need|indeed|speed|satisfied|frustrated|exhausted|concerned|ashamed|determined|finished|dressed|retired|limited|experienced|advanced|red|bed|become|come|run|read|been|felt|slept|stood)";
const ADVERB = "(?: not| never| ever| already| just| always| also| still| recently| only| even| all| both|n't| \\w+ly)*";
/** -ing로 끝나지만 동사가 아닌 말. */
const NOT_ING = "(?!(?:during|nothing|something|anything|everything|morning|evening|king|ring|thing|string|spring|ceiling|building|wedding|according|sibling|wing|sing|bring|boring|interesting|exciting|amazing|surprising|parking|clothing|training|meeting|painting|beginning|warning|dining|boarding|housing|pudding|feeling|missing|willing|outstanding|concerning|regarding|including|considering|depending|following)\\b)";
const ING = `${NOT_ING}\\w{2,}ing\\b`;
const COMPARED = "(?:better|worse|more|less|fewer|further|farther|(?!(?:other|never|over|after|ever|however|under|water|rather|together|either|neither|number|whether|another|per|her|matter|later|offer|order|dinner|summer|winter|paper|power|remember|consider|former|inner|enter|answer|letter|weather|corner|center|river|member|user|upper)\\b)\\w{2,}er)";
const BASE =
  "(?:accept|ask|be|become|believe|breathe|build|buy|call|carry|catch|change|check|choose|clean|come|cook|cry|cut|decide|do|eat|explain|fall|feel|fill|find|finish|fix|focus|forget|get|give|go|grow|have|hear|help|hold|imagine|improve|join|keep|know|laugh|learn|leave|live|look|lose|make|meet|move|open|pay|pick|play|prepare|put|read|realize|relax|remember|rest|run|save|see|seem|sell|send|show|sit|sleep|smile|speak|spend|stand|start|stay|stop|study|take|talk|tell|think|try|understand|use|wait|wake|walk|want|watch|wear|win|work|worry|write)";
const ADJ =
  "(?:happy|happier|easy|easier|simple|simpler|sad|clean|safe|safer|warm|cool|cold|hot|hard|harder|difficult|better|worse|angry|nervous|possible|impossible|calm|quiet|busy|interesting|clear|special|awake|alive|comfortable|useful|sick|hungry|sleepy|proud|famous|strong|stronger|healthy|dry|fresh|open|closed|empty|amazing|boring|helpful|relaxing|unique|popular|faster)";
const JUDGE =
  "(?:important|easy|easier|hard|harder|difficult|nice|good|great|fun|best|better|possible|impossible|necessary|safe|cheaper|strange|wonderful|a good idea|a pleasure|common|normal|rude|dangerous|exciting|interesting|helpful|useful|enough|rare|essential|crucial|worth it|lovely|sad|amazing|cool|too late|not easy)";
const ASKING = "(?:know|knew|known|tell me|told me|ask|asked|wonder|wondered|wondering|see|find out|found out|figure out|figured out|decide|decided|explain|explained|show me|show you|showed me|understand|sure|no idea|learned|check|guess|forget|forgot|remember|matter)";

const re = (pattern: string) => new RegExp(pattern);
const has = (...patterns: string[]) => {
  const all = patterns.map(re);
  return (low: string) => all.some((one) => one.test(low));
};
/** 첫째 모양이 있고 둘째 모양이 없을 때. */
const but = (yes: string, no: string) => {
  const [want, skip] = [re(yes), re(no)];
  return (low: string) => want.test(low) && !skip.test(low);
};

/** 소문자로 바꾼 문장 하나를 본다. 차례가 곧 먼저 보일 순서. */
const RULES: readonly [string, (low: string) => boolean][] = [
  ["conditional-inversion", but(`(?:^|, )(?:should (?:you|we|they|any\\w*|it|he|she) |had ${SUBJ}${ADVERB} ${PP}\\b|were ${SUBJ} (?:\\w+ )?to )`, "\\?$")],
  ["4:1", has(`\\bif\\b.*(?:\\bhad|'d|hadn't)${ADVERB} ${PP}\\b.*\\b(?:would|could|might)(?:n't| not)? have\\b`, `\\b(?:would|could|might)(?:n't| not)? have ${PP}\\b.*\\bif\\b.*(?:\\bhad|'d|hadn't) `)],
  ["5:0", but(`^if\\b.*(?:\\bhad|hadn't)${ADVERB} ${PP}\\b.*, .*\\b(?:would|could|might)(?:n't| not)? \\w+`, "\\b(?:would|could|might)(?:n't| not)? have\\b")],
  ["4:0", but(`^(?:even )?if (?:i|you|we|he|she|they|it|there|the \\w+|my \\w+)(?:'d| \\w+ed| were| was| had| could| knew| lived| went| got| did| didn't| weren't| wasn't)\\b.*(?:\\b(?:would|wouldn't|could|might)\\b|'d )|(?:'d|\\bwould|\\bwouldn't)\\b(?! like).* if (?:i|you|we|he|she|they|it|there) (?:were|was|had|could|knew|\\w+ed|didn't)\\b`, "\\bas if\\b")],
  ["4:4", has(`\\bwish(?:ed|es)? (?:that )?(?:i|you|we|he|she|they|it|there|the \\w+|my \\w+)(?:'d| were| was| had| could| would| knew| didn't| weren't| wasn't| hadn't| \\w{3,}ed)\\b`, `\\bshould(?:n't| not)? have ${PP}\\b`)],
  ["future-perfect", has(`\\bwill(?: not)?${ADVERB} have${ADVERB} ${PP}\\b`)],
  ["5:1", has(`^(?:never|not only|rarely|seldom|hardly|little|only then|not until [^,]+,?)(?: again| before)? (?:have|has|had|do|does|did|is|are|was|were|will|can|could)\\b`, `^what (?:i|we|you|he|she|they|really|surprised|makes|made|matters)\\b[^?]* (?:is|was) [^?]*$`, `^it (?:is|was) (?:the |my |a )?(?:\\w+ )?\\w+ who \\w+`, "\\b(?:i|we|they|you) do (?:love|like|hope|think|want|need|believe|enjoy|remember|understand)\\b(?![^?]*\\?)")],
  ["subjunctive-that", has(`\\b(?:recommend|insist|demand|propose|request)(?:s|ed)? (?:that )?(?:you|he|she|we|they|i|the \\w+|all \\w+) (?!(?:is|are|was|were|has|had|will|can|should|a|an|the|as|some|this|that|my|to|for)\\b|\\w+(?:s|ed)\\b)\\w+`, `\\b(?:i|we|i'd|he|she) suggest(?:ed)? (?:that )?(?:you|he|she|we|they|i) ${BASE}\\b`)],
  ["3:7", has(`\\bso (?!(?:every\\w+|some\\w*|no\\w+|people|that|then|far|long|now|what|if|when|glad|sure|happy|sorry|${SUBJ.slice(3, -1)})\\b)\\w+ (?:\\w+ ){0,2}that (?:${SUBJ}|even|no)\\b`, "\\bsuch (?:an? )?(?:\\w+ ){1,3}that (?:i|you|we|he|she|they|it|the|my)\\b")],
  ["too-enough", has(`\\btoo (?!many of)\\w+ (?:for \\w+ )?to ${BASE}\\b`, `\\benough (?:\\w+ )?(?:for \\w+ )?to ${BASE}\\b`)],
  ["pair", has("\\bboth [^,.]+ and\\b", "\\beither [^,.]+ or\\b", "\\bneither [^,.]+ nor\\b", "\\bnot only\\b.*\\bbut\\b")],
  ["relative-case", has("\\w \\bwhose\\b(?![^.]*\\?$)", "\\w (?:who|for|to|with|of|from|by) whom\\b", "\\w,? whom\\b")],
  ["those", has("\\bthose (?:who|of|that)\\b", "\\b(?:than|as|like|to|from) that of\\b")],
  ["relative-adverb", has("\\b(?:place|places|spot|restaurant|cafe|city|town|village|house|area|areas|room|country|park|store|shop|office|building|school|street|corner|website|page|situation|neighborhood|beach|gym|kitchen|point|part|case|world) where\\b", "\\b(?:day|days|time|times|moment|year|week|summer|night|age|period) when\\b", "\\breasons? why\\b")],
  ["3:5", has(`\\b(?:people|person|man|woman|friend|friends|someone|somebody|anyone|everyone|student|students|children|kids|child|boy|girl|guy|teacher|manager|customers?|workers?|scientists|members?|one|ones|neighbors?|guests?|visitors?) who(?:'s|'ve|'re|\\b)(?! (?:is|was) it)`, `[a-z], (?:which|who) (?:is|was|are|were|has|had|have|can|will|would|makes?|made|means|${SUBJ}|\\w+s|\\w+ed)\\b`, "\\b(?:in|on|of|for|to|from|through|at|by|with) which\\b(?! \\w+ (?:do|did|is|are))", `\\b(?:a|an|the|this|some|any|many|two|three|something|anything|everything|nothing)(?: (?!fact|idea|news|belief|evidence|hope|feeling|claim|chance|notion|manager|doctor|assumption|view)\\w+){0,2}(?<!\\b(?:is|was|say|said|says|so|such|think|know|knew|told|tell|hope|sure|fact|idea|news|belief|evidence|feeling|claim|chance|notion|now|all|ways?|view|assumption|see|saw|found|show|shows|shown|suggests?|believe|like|than|of|by)) that (?:is|was|are|were|has|have|had|can|could|will|would|makes?|helps?|looks?|goes|comes?|i|we|you|i'd|i'm|i've|you're|we'd)\\b`)],
  ["clause-noun", has("\\bwhether\\b", `\\b(?:that's|this is|is|was|about|do|did|exactly|love|loved|like|liked|hear|heard|from|believe) what (?:i|you|we|he|she|they|it|the \\w+|happened|makes|made)(?:'\\w+)?(?= \\w)(?![^.]*\\?)`)],
  ["indirect-question", but(`\\b${ASKING} (?:exactly )?(?:where|why|how|who|what|which|if)(?:'s| (?!to\\b)\\w+)`, "\\b(?:is|was|are|were|do|did) (?:see|guess|sure) (?:who|what)\\?$|[,:] (?:what|why|how|who|where) ")],
  ["3:10", but(`\\b(?:told (?:me|us|him|her|them|you|everyone|my \\w+|the \\w+)|said|asked (?:me|us|him|her|them|my \\w+|the \\w+)) (?:that |if |whether )?(?:i|you|he|she|they|we|it|the \\w+|his|her|my)(?:'d| (?:was|were|had|would|could|should|wanted|needed|liked|didn't|wasn't|couldn't|might|\\w+ed))\\b`, "[\"“”]")],
  ["as-as", has(`\\b(?:as|not so) (?!(?:well|soon|long|far|if|though|part|of|to|for|in|with|usual|${SUBJ.slice(3, -1)})\\b)\\w+ (?:\\w+ ){0,3}?as\\b(?! (?:if|though|well)\\b)`)],
  ["comparative-adverb", has(`\\b(?:much|far|even|a lot|a little|a bit|slightly|significantly|considerably|way) (?<!(?:how|too|so|as|that) much )${COMPARED}\\b(?! than that\\?)`)],
  ["5:2", has(`^(?:not )?${ING}(?! (?:is|was|are|were|a[st] )\\b)[^,]{2,60}, (?:${SUBJ}|[a-z]+ \\w+ed)\\b`, "^(?:built|located|founded|compared|surrounded|designed|inspired|known|given|born|based|covered|made|written) [^,]{3,60}, ", "[a-z]{2,}, (?:thus |thereby |not )?(?:making|causing|leaving|allowing|giving|creating|suggesting|resulting|thinking|hoping|knowing|using|trying|holding|saying|wondering|pretending|showing|helping|looking|waiting|meaning) \\w+")],
  ["5:4", has("\\b(?:although|even though|though|even so|admittedly)\\b")],
  ["conj-purpose", has(`\\bso that ${SUBJ}\\b`, "\\bin order that\\b")],
  ["conj-if", has("\\bunless\\b", "\\bprovided (?:that|you)\\b", `\\bas long as ${SUBJ}\\b`, `\\bin case ${SUBJ}\\b`, "\\bonly if\\b")],
  ["conj-reason", has("\\bnow that (?:i|you|we|he|she|they|it|the|my)\\b"), ],
  ["tag-question", has("[a-z0-9], (?:is|are|was|were|do|does|did|will|can|could|would|have|has|should)(?:n't)? (?:it|you|he|she|they|we|i|there)\\?$")],
  ["negative-question", has("^(?:but |and |so |well, )?(?:isn't|aren't|don't|doesn't|didn't|won't|can't|couldn't|wouldn't|haven't|hasn't|wasn't|weren't|shouldn't) (?:you|it|he|she|they|we|i|that|there|this|the)\\b.*\\?$")],
  ["suggestions", has("^(?:\\w+, |so |then )?(?:why don't (?:you|we|i)|how about|what about|let's|shall we|why not)\\b")],
  ["choice-question", but("^(?:\\w+, )?(?:do|does|did|is|are|would|should|will|can|was|were|have|which)\\b[^?]* or [^?]+\\?$", "\\bor (?:not|so|something|anything|two|more)\\b")],
  ["4:5", has(`\\bused to (?!the\\b|it\\b|this\\b|that\\b)\\w+`, "\\b(?:get|got|getting|be|been|i'm|not|am|is|are|was|were) (?:\\w+ )?used to (?:the|it|this|that|\\w+ing)\\b")],
  ["4:3", has(`\\b(?:must|might|may|could|can't|couldn't)(?: not)? have ${PP}\\b`, "\\b(?:it|that|you|he|she|they|there) must be\\b(?! \\w+ed\\b)", `\\bmight(?: not)? (?:be|${BASE})\\b`)],
  ["causative", has(`\\b(?:let|lets|letting|make|makes|made|making|help|helps|helped|helping) ${WHOM} (?:not )?${BASE}\\b`, `\\b(?:have|has|had|having) (?:him|her|them|someone|people|my \\w+|the \\w+) (?:call|check|send|bring|do|fix|wait|look|come|help)\\b`, "\\b(?:have|has|had|having|get|got|getting) (?:it|(?:my|your|the|his|her|our|their) \\w+) (?:repaired|fixed|checked|cut|delivered|cleaned|done|painted|replaced|removed|washed|serviced|installed|tested|signed)\\b")],
  ["object-complement", has(`\\b(?:make|makes|made|making|keep|keeps|kept|keeping|find|found|leave|leaves|left) (?:me|you|him|us|them|it|everyone|people|things|(?:the|my|your|his|her|our|their) \\w+) (?:\\w+ly |very |so |really |too |more |much )?${ADJ}\\b(?! (?:things|food|place|time|stuff|people|day|water|air)\\b)`)],
  ["dummy-it", has(`\\b(?:it's|it is|it was|it would be|it will be|it'll be|it can be|isn't it|is it|was it|it isn't|it's not|it wasn't)(?: (?:very|really|so|also|always|not|quite|more|pretty|just|still|often|usually|much|even|kind of))* ${JUDGE} (?:for (?:\\w+ ){1,2})?(?:to \\w+|that )`, "\\bit (?:takes|took|would take|will take)(?: \\w+){1,5} to \\w+", `\\bit (?:seems|seemed|turns out|turned out|appears|looks like|feels like) (?:that )?(?:i|you|we|he|she|they|it|there)\\b`)],
  ["give-two-objects", has("\\b(?:give|gives|gave|giving|given|send|sends|sent|sending|show|shows|showed|showing|buy|bought|bring|brought|lend|lent|offer|offered|teach|taught|pass|hand|handed|make|made|get|got|tell|told) (?:me|him|us|them|you|her) (?:a|an|the|some|my|your|his|their|these|those|any|one|two|three)\\b(?! (?:one|other) (?:day|night|time))")],
  ["prep-gerund", has(`\\b(?:by|without|before|after|instead of|good at|interested in|about|of|for|from|when it comes to|look forward to|looking forward to|thanks for|sorry for) (?:not )?${ING}`)],
  ["gerund-subject", has(`^(?:and |but |so )?${ING}(?: (?!(?:is|was)\\b)[\\w']+){0,6} (?:is|was|isn't|wasn't|takes|helps|makes|made|can (?:be|help|make)|will|saves|gives|gave|would|feels|became)\\b(?![^?]*\\?)`)],
  ["purpose-infinitive", but("^to \\w+ [^,]{3,}, \\w+", "^to (?:be (?:honest|fair|sure)|me|my|you|your|the|a|this|that|us|him|her|his|our|their|tell)\\b"), ],
  ["purpose-infinitive", has("\\b(?:in order|so as)(?: not)? to \\w+")],
  ["there-is", but("\\bthere(?:'s| is| are| was| were| will be| would be| has been| have been| isn't| aren't| wasn't| weren't| might be| must be)\\b|\\b(?:is|are|was|were) there\\b", "\\b(?:over|out|up|down|in|who|what|who's|what's) there(?:'s| is)\\b|\\b(?:is|are|was|were) there (?:for|with|when|at|to|by)\\b")],
  ["2:3", has(`\\bthe (?:\\w+ )?(?:most \\w+|least \\w+|best|worst|(?!(?:rest|west|forest|guest|test|request|interest|chest|nest|harvest|honest|quest|protest|contest|priest|east|past|pest|digest|invest|arrest|suggest|vest|modest)\\b)\\w{2,}est)\\b`, `\\b${COMPARED} (?:\\w+ ){0,4}?than\\b`, "\\bone of the (?:most|\\w+est)\\b")],
  ["4:2", but(`\\b(?:i|you|we|he|she|they|it|who|that|\\w+s|\\w+) had${ADVERB} (?!had\\b)(?:${IRREGULAR}|gone|\\w{2,}ed)\\b|\\bhadn't ${PP}\\b|\\b(?:i|you|we|he|she|they|it)'d${ADVERB} (?:been|gone|done|\\w+(?:ken|ten|ven)|forgotten|${IRREGULAR.split("|").filter((one) => !["come", "cut", "hit", "put", "read", "run", "set", "shut", "spread", "become"].includes(one)).join("|")})\\b`, "\\bif\\b|\\bhad (?:need|bed|red|set|cut|put|read|run|left over)\\b")],
  ["3:6", has(`\\b(?:am|is|are|was|were|be|been|being|isn't|aren't|wasn't|weren't|get|gets|got)(?: not| also| already| always| usually| often| \\w+ly| all| still| just)? (?!${FEELING}\\b)(?:${IRREGULAR}|done by|\\w{3,}ed)\\b(?! (?:up|off) (?:at|early))`)],
  ["3:0", has(`\\b(?:have|has|haven't|hasn't|i've|you've|we've|they've|who've)(?: (?:you|we|they|i|he|she|it))?${ADVERB} (?!(?:need|bed|red|cut|set|read|run)\\b)(?:${IRREGULAR}|gone|done|had|\\w{2,}ed)\\b`, "\\b(?:it|he|she|that|there)'s (?:\\w+ )?been\\b")],
  ["3:1", has(`\\b(?:was|were|wasn't|weren't)(?: \\w+ly| just| still| all| not)? (?!going to)${ING}`)],
  ["emotion-participle", has("\\b(?:surprising|surprised|interesting|exciting|excited|boring|bored|confusing|confused|embarrassing|embarrassed|disappointing|disappointed|amazing|amazed|annoying|annoyed|relaxing|relaxed|frightening|frightened|shocking|shocked|satisfying|satisfied|frustrating|frustrated|exhausting|exhausted)\\b")],
  ["participle-noun", but(`\\b(?:people|man|woman|men|women|someone|anyone|person|boy|girl|students|children|kids|customers|visitors|passengers|those) ${ING} (?:\\w+ ){0,1}(?:in|on|at|for|to|with|by|from|the|a)\\b`, `\\b(?:see|saw|seen|hear|heard|watch|watched|watching|notice|noticed|feel|felt|is|are|was|were|of|keep|kept)\\b(?: \\w+){0,3} ${ING}`)],
  ["link-adverb", has("(?:^|; )(?:however|therefore|moreover|furthermore|nevertheless|nonetheless|in addition|as a result|consequently|otherwise|for this reason|on the other hand|in contrast|similarly),? \\w")],
  ["4:6", has("^(?:anyway|by the way|speaking of \\w+|besides|in short|overall|after all|first of all|on top of that|for example|for instance), ")],
  ["prep-despite", has("\\b(?:despite|in spite of|except|apart from|aside from|regardless of)\\b")],
  ["prep-reason", has("\\b(?:due to|because of|owing to|on account of)\\b")],
  ["prep-about", has("\\b(?:regarding|concerning|in addition to|in regard to|with regard to)\\b")],
  ["that-clause", has(`\\b(?:think|know|hope|believe|say|says|said|heard|sure|glad|guess|feel|found|find|realize|realized|realizes|mean|means|notice|noticed|learn|learned|show|shows|showed|shown|suggest|suggests|happy|afraid|see|saw|thought|felt|knew|told \\w+|tell \\w+|remember|forget|forgot|agree|explain|explained|decided|worry|worried|fact|idea|discovered) that (?:${SUBJ}|most|many|some|all|\\w+s)\\b(?! of\\b)`, "\\b(?:think|thinks|hope|guess|thought|wish|believe|i'm sure|i'm glad|i'm afraid|i know|i knew) (?:i|we|he|she|they|it|you|there)(?:'\\w+| \\w+)")],
  ["3:2", but(`\\bif (?:${SUBJ}|you're|it's|i'm|there's|there's|we're|they're|anything|something|possible)\\b`, `\\b(?:would|could|might)\\b|\\b(?:as|even|what|only) if\\b|\\b${ASKING} if\\b`)],
  ["reflexive", has("\\b(?:myself|yourself|himself|herself|itself|ourselves|yourselves|themselves)\\b")],
  ["conj-time", has("\\b(?:until|before|after|once) (?:i|you|we|he|she|they|it|there)(?:'\\w+)? \\w+", "\\b(?:while|as soon as|by the time) (?:i|you|we|he|she|they|it|there|the \\w+|my \\w+)(?:'\\w+)? \\w+")],
  ["conj-time", has(`(?:^|[a-z],? )when (?:i|you|we|he|she|they|it|there)(?:'\\w+)? \\w+(?![^.]*\\?)`)],
  ["3:4", has(`\\b(?:want|wants|wanted|need|needs|needed|hope|hopes|hoped|decide|decides|decided|plan|plans|planned|planning|try|tries|tried|trying|forget|forgot|learn|learned|agree|agreed|promise|promised|refuse|refused|expect|expected|manage|managed|afford|offered|chose|choose|seem|seems|seemed)(?: not| me| you| him| her| them| us)? to (?!the\\b|a\\b|my\\b|your\\b|it\\b|this\\b)\\w+`, `\\b(?:enjoy|enjoys|enjoyed|finish|finished|avoid|avoids|avoided|mind|keep|keeps|kept|stop|stopped|consider|considered|practice|quit|regret|imagine|suggested|start|started|like|love|hate) ${ING}`)],
  ["3:3", has(`\\b(?:should|shouldn't|must|mustn't|have to|has to|had to|don't have to|doesn't have to|ought to|had better|you'd better) (?:not )?(?!have\\b)\\w+`)],
  ["another-other", has("\\banother\\b(?! (?:day|time)\\b)", "\\b(?:the others?(?! (?:hand|day|night|side)\\b)|others|each other|one another)\\b")],
  ["wh-questions", has("^(?:\\w+, |and |but |so )?(?:what|where|when|why|who|whose|which|how)\\b.*\\b(?:do|does|did|is|are|was|were|can|could|will|would|should|have|has)\\b.*\\?$")],
  ["2:7", has("\\b(?:usually|hardly ever|rarely|seldom|hardly|barely)\\b", "\\b(?:i|we|he|she|they|you|it) (?:often|sometimes|always|never) \\w+")],
  ["imperative", has("^(?:please|don't|never|do not) (?!you\\b|i\\b|we\\b|they\\b)\\w+(?! (?:i|we|he|she|they|have|had))[^?]*$")],
  ["quantity", has("\\b(?:each|every) (?!(?:other|day|time|year|week|morning|night|evening|month)\\b)\\w+", "\\b(?:several|a few|plenty of|a number of|a couple of) \\w+", "\\b(?:most|some|all|many|half) of (?:the|my|them|us|it|these|those)\\b")],
];

/** 이 문장에 쓰인 문법 카드, 드문 구조 먼저. */
export function grammarNotes(language: string, text: string, max = MAX_GRAMMAR): GrammarCard[] {
  if (language !== "en") return [];
  const low = text.trim().replaceAll("’", "'").replace(/\s+/g, " ").toLowerCase().replace(/\b(would|could|should|might|must|will)'ve\b/g, "$1 have");
  // 낱말 몇 개짜리 조각(보기·제목)에는 문장 구조가 없다.
  if (low.split(" ").length < 4) return [];
  const out: GrammarCard[] = [];
  for (const [id, hit] of RULES) {
    if (out.length >= max) break;
    const key = `g|${id}`;
    if (out.some((one) => one.key === key) || !hit(low)) continue;
    const card = grammarCard("en", key);
    if (card) out.push(card);
  }
  return out;
}
