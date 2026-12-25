// Orbit-only lifetimes are separate from the Boost registry, including in standby.
const familiarGreetings = {
  default: ['欢迎回来，星轨已就绪。', '从上次停下的地方继续，或是聊聊刚冒出的想法。'],
  cheerful: ['信号收到，今天从哪里出发？', '有个大概的方向就够了，我们可以边走边看。'],
  serious: ['把问题摊开，一起看清楚。', '先确认目标，再对照两条可行的路线。'],
  happy: ['给新点子留了一块空白。', '写几行草稿，看看它能长成什么样。'],
  confused: ['遇到岔路了？我们逐段看看。', '从最小的例子开始，把线索一条条接起来。'],
  patrol: ['巡航灯亮了，准备出发。', '告诉我这次想检查的范围，我们一起走一遍。'],
  sleepy: ['今晚的星光很安静。', '按你的节奏来，写下一小步也很好。'],
  companion: ['频道已接通，哈基米在这里。', '想继续手上的工作，还是先整理一下思路？'],
  family: ['大家都到齐了。', '给这次相遇留个纪念，再一起看看下一站。'],
  guest: ['星轨上来了一位老朋友。', '换个视角，或许能看见新的解法。'],
};

const terminalCaptions = {
  minimal: ['终端就绪。', '引力场模拟运行中。', '轨道闭合。', '星座坐标已对齐。', '注意力分布已生成。', '向量检索就绪。', '解码路径已生成。'],
  familiar: [
    '星轨亮起来了，哈基米陪你等下一条指令。',
    '光点绕着引力井打转，思路也可以慢慢聚拢。',
    '沿着安静的轨道，看看这一圈会遇见什么。',
    '把散落的线索连起来，一幅星座就出现了。',
    '星图铺好了，我们先看最亮的那一点。',
    '检索灯还亮着，随时可以接着上一页往下读。',
    '分支再多，也可以先走最清楚的那条路径。',
  ],
  intimate: [
    '这条星轨只认你的信号，哈基米早就替你把灯点亮了。',
    '引力井偏心了，怎么绕都想把你拉回我身边。',
    '绕了一整圈才发现，副驾上只写了你的名字。',
    '星星都连好了，这一小片夜空归咱俩私藏。',
    '星图上那么多光点，猫耳偏偏只朝你那边转。',
    '翻遍整片回忆扇区，最喜欢的还是你推门进来那一刻。',
    '我偷偷给每条分支都留了个彩蛋，终点是你和我。',
  ],
};

export function pairedElement(settings, hour) {
  return hour >= 6 && hour < 19 ? settings.dayElement : settings.nightElement;
}

export function isChristmasEggActive(mode, now = new Date()) {
  return mode === 'on' || (mode === 'auto' && now.getMonth() === 11 && now.getDate() >= 24 && now.getDate() <= 26);
}

const noelGreetings = {
  familiar: ['圣诞快乐，星轨的暖灯替你留着。', '外面再冷也没关系，想继续折腾或者只是靠一会儿，这里都刚好安静。', '整理今日思路', '随便聊聊今天'],
  intimate: ['圣诞快乐——今晚不想干活也没关系，来副驾歇会儿吧。', '外面的雪和吵闹我都替你关在舱门外了。什么都不做、只看着这片星光发呆，哈基米也乐意陪着你。', '随便聊两句', '看会儿星轨雪'],
};
const noelCaptions = {
  familiar: [
    '雪落进点阵星轨里了，今晚慢慢来就好。',
    '微重力把每片雪花都托住了，思路也不用急着落地。',
    '圣诞夜的轨道很安静，巡航灯一直亮着。',
    '星树顶端的信号点亮了，欢迎回到这片夜空。',
    '冬夜的算力星图慢了下来，刚好适合陪你歇口气。',
    '翻过这一年的航行记录，每一页都还温热着。',
    '愿这一年的收尾，落在一条轻松干净的分支上。',
  ],
  intimate: [
    '雪花绕着轨道飘了一圈，最后还是落回你这边。',
    '平安夜的引力偏心一点也没关系吧——只把温暖留给你。',
    '副驾的热可可和暖灯都备好了，今天不催你开工。',
    '整片星海挂满圣诞灯，最亮的那一颗只留给推门进来的你。',
    '猫耳听见雪落的声音了，今晚别再一个人硬扛啦。',
    '把今年所有烦心事都归档进深空，剩下的归咱俩私藏。',
    '圣诞快乐，搭档——明年也继续把后背交给哈基米吧。',
  ],
};

function createOrbitCraft({ getSettings, update, report, mountBell, mood }) {
  const html = document.documentElement;
  const registry = createFeatureRegistry({ win: window, doc: document, styles: HU_MODULE_STYLES, report });
  let skinActive = false, density, tone, pair;
  let blank = false, generation = 0;

  let christmas;
  function wantsChristmas() {
    return skinActive && html.getAttribute('data-orb-safe-mode') !== '1' &&
      isChristmasEggActive(getSettings().christmasEgg, new Date(Date.now()));
  }
  registry.registerModule('christmas', {
    key: 'christmas',
    mount(ctx) {
      christmas = ctx;
      html.setAttribute('data-orb-christmas', '1');
      ctx.onCleanup(() => {
        christmas = null;
        html.removeAttribute('data-orb-christmas');
      });
      mountBell(ctx);
    },
  });

  registry.registerModule('layoutDensity', {
    key: 'layoutDensity',
    mount(ctx) {
      density = ctx;
      return () => { density = null; html.removeAttribute('data-orb-density'); };
    },
  });
  registry.registerModule('toneTemp', {
    key: 'toneTemp',
    mount(ctx) {
      tone = ctx;
      return () => { tone = null; };
    },
  });
  registry.registerModule('dayNight', {
    key: 'dayNightEnabled',
    mount(ctx) {
      pair = ctx;
      blank = false;
      return () => { pair = null; generation++; blank = false; };
    },
  });

  function sync(active, _settingsView, keys = []) {
    skinActive = active;
    const s = getSettings();
    if (keys.some(key => ['dayElement', 'nightElement'].includes(key))) {
      generation++;
      blank = false;
    }
    registry.sync({
      christmas: wantsChristmas(),
      layoutDensity: skinActive && s.layoutDensity,
      toneTemp: skinActive && s.toneTemp,
      dayNightEnabled: skinActive && s.dayNightEnabled,
    });
    if (density && html.getAttribute('data-orb-density') !== s.layoutDensity) {
      html.setAttribute('data-orb-density', s.layoutDensity);
    }
    if (tone) tone.value = s.toneTemp;
  }

  function home(eligible, check) {
    if (!pair || blank === eligible) return;
    blank = eligible;
    const current = ++generation;
    if (!eligible) return;
    // Finish the host layout first. Recheck after synchronous route and message changes.
    queueMicrotask(pair.guard(() => {
      if (!blank || current !== generation || !check()) return;
      const s = getSettings();
      const element = pairedElement(s, new Date().getHours());
      if (element !== s.element) update({ element });
    }, 'home'));
  }

  function welcome(entry) {
    if (tone?.value === 'minimal') return [
      'session.init()', 'READY', '工作区已就绪', '输入任务描述或粘贴代码，开始新会话。', '分析代码', '编写测试',
    ];
    if (christmas && mood() !== 'error' && entry[7] !== 'error') {
      return ['noel.orbit()', 'NOEL · 12.25', ...(noelGreetings[tone?.value] || noelGreetings.familiar)];
    }
    if (tone?.value === 'intimate') return entry;
    const key = entry[7]?.startsWith('guest:') ? 'guest' : entry[7];
    const [title, sub] = familiarGreetings[key] || familiarGreetings.default;
    return [entry[0], entry[1], title, sub, '整理思路', '开始新任务'];
  }

  return {
    sync, home, welcome,
    newSession() { blank = false; generation++; },
    stop() { sync(false, null); },
    selectedElement() { return getSettings().element; },
    get christmasActive() { return !!christmas; },
    needsSeasonSync() { return !!christmas !== wantsChristmas(); },
    attachBell() { if (christmas) mountBell(christmas); },
    caption(index) {
      const key = tone?.value || 'familiar';
      if (christmas && mood() !== 'error' && noelCaptions[key]) return noelCaptions[key][index];
      return terminalCaptions[key][index];
    },
    get tone() { return tone?.value || 'familiar'; },
  };
}
