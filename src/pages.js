// Titles and descriptions for the indexable pages. The build writes them into
// each page's static HTML (vite-plugin-docs.ts) and main.ts sets the same
// titles at runtime, so the two never disagree.
export const SITE_NAME = '大字屏';
/**
 * Site-level search keywords (Baidu still reads the keywords meta; Google
 * ignores it). Emitted on every page's head by the build.
 */
export const KEYWORDS = '大字屏,全屏大字,滚动字幕,手持弹幕,荧光字幕,LED字幕,弹幕屏,接机牌,应援大字,大字滚动,big text,fullscreen text';
/** The project's source code, linked from the landing page footer. */
export const SOURCE_URL = 'https://github.com/mdview2026/bigwords';
/** The site's ICP filing (沪ICP备…); every public page's footer shows it,
    linking to the MIIT registry as the filing rules require. */
export const ICP_NUMBER = '沪ICP备2026000524号-10';
export const ICP_URL = 'https://beian.miit.gov.cn/';
/**
 * The Android installer served by bigwords.cn (deploy-bigwords.bat uploads
 * android\dist\bigwords_<VERSION>.apk). The versioned filename is immutable,
 * so buttons and QR codes never serve a stale download the way a rolling
 * -latest alias could.
 */
export function apkUrl(version) {
    return `https://bigwords.cn/download/bigwords_${encodeURIComponent(version)}.apk`;
}
/**
 * The effect detail pages (/effects/<id>), keyed by effect id. Spread into
 * PAGES so the sitemap and the build pick all of them up; the showcase's own
 * copy (scenes, steps) lives in src/effects/showcase-markup.ts.
 */
export const EFFECT_PAGES = {
    poster: {
        path: '/effects/poster',
        title: '黄海报效果 — 黑底黄字全屏大字，接机应援海报屏 | 大字屏',
        description: '黑底黄字的海报式全屏大字：接机牌、演唱会应援、店门口促销，写一句话就铺满手机、平板或电视，还能生成二维码传到别的屏幕。',
    },
    onair: {
        path: '/effects/onair',
        title: '直播中效果 — 红底白字呼吸闪烁，直播/进行中提示屏 | 大字屏',
        description: '红底白字的「直播中」效果，带呼吸动效：直播间门牌、录制中提示、店铺营业灯牌，全屏一秒看清。',
    },
    rainbow: {
        path: '/effects/rainbow',
        title: '彩虹效果 — 彩虹流动大字，生日祝福应援全屏 | 大字屏',
        description: '彩虹流动的全屏大字：生日派对、婚礼应援、节日打 call 的气氛担当，手机、平板、电视都能全屏播放。',
    },
    sign: {
        path: '/effects/sign',
        title: '指示牌效果 — 标题加正文指示牌，接机口展会导览 | 大字屏',
        description: '大标题加正文的指示牌效果：机场车站接机口、展会分场馆导览、门店指路、考场指引，一条链接就是一块牌子。',
    },
    welcome: {
        path: '/effects/welcome',
        title: '欢迎效果 — 欢迎回家迎宾大字，酒店前台店铺 Wi-Fi | 大字屏',
        description: '柔和粉底配呼吸动效的迎宾大字：欢迎回家、酒店前台迎宾、店铺 Wi-Fi 展示，打开就是全屏。',
    },
    ticker: {
        path: '/effects/ticker',
        title: '滚动字幕效果 — 手机/平板/电视全屏滚动大字 | 大字屏',
        description: '全屏滚动字幕：店铺促销、直播信息条、接机口跑马灯、展会通知，绿字黑底在手机、平板、电视上一圈圈滚过去。',
    },
    type: {
        path: '/effects/type',
        title: '打字机效果 — 逐字打出再删掉，直播暖场悬念大字 | 大字屏',
        description: '打字机效果的全屏大字：直播暖场文案、课堂开场词、产品发布的悬念字，一个字一个字打出来再删掉。',
    },
    bounce: {
        path: '/effects/bounce',
        title: '弹一下效果 — 弹跳提醒大字，叫号活动开场 | 大字屏',
        description: '弹跳效果的全屏大字：叫号提醒、活动开场、促销重点强调，弹一下就稳住，醒目但不吵。',
    },
    quiet: {
        path: '/effects/quiet',
        title: '请安静效果 — 考场录制请勿打扰全屏提示 | 大字屏',
        description: '请安静效果：考场「考试中」、录制现场、会议室勿扰的全屏提示，深色底红字够醒目。',
    },
    flash: {
        path: '/effects/flash',
        title: '闪一下效果 — 黄黑闪烁促销大字，限时特价清仓 | 大字屏',
        description: '黄黑闪烁的全屏大字：限时特价、清仓甩卖、开业酬宾，促销重点想被错过都难。',
    },
    chalk: {
        path: '/effects/chalk',
        title: '黑板效果 — 黑板手写体菜单课程表大字 | 大字屏',
        description: '黑板绿底手写体的全屏大字：咖啡馆手写菜单、课堂课程表、民宿欢迎板、市集摊位招牌。',
    },
    paper: {
        path: '/effects/paper',
        title: '白纸黑字效果 — 会议通知告示全屏白底黑字 | 大字屏',
        description: '白纸黑字的全屏通知：会议进行中、办公室告示、考试安排公示、前台访客提示，正式场合用它。',
    },
    shake: {
        path: '/effects/shake',
        title: '抖一下效果 — 抖动提醒大字，排队叫号安全提示 | 大字屏',
        description: '抖动效果的全屏大字：排队叫号的注意提醒、安全警告、重要通知强调，抖两下抓住注意力。',
    },
    night: {
        path: '/effects/night',
        title: '夜色效果 — 深紫淡入晚间氛围大字，影院夜市 | 大字屏',
        description: '深紫夜色慢慢淡入的全屏大字：酒吧夜间氛围屏、影院入场提示、晚安屏、夜市摊位。',
    },
    credits: {
        path: '/effects/credits',
        title: '谢幕效果 — 演出结束向上滚动谢幕字幕 | 大字屏',
        description: '从下往上滚动的谢幕字幕：演出结束谢幕、婚礼答谢、毕业致谢，仪式感拉满。',
    },
};
export const PAGES = {
    landing: {
        path: '/',
        title: '大字屏 BIGWORDS — 全屏大字工具，把一句话铺满整块屏幕',
        description: '免费的全屏大字与滚动字幕工具：在手机、平板、电视上把一句话铺满屏幕。支持手持弹幕、荧光字、倒计时与二维码，接机、应援、店铺 Wi-Fi、直播提词都能用。无需注册，文字只留在本机。',
    },
    app: {
        path: '/app',
        title: '写大字 · 大字屏',
        description: '选一个效果，写一句话，调好颜色就全屏播放。文字、颜色和设置会留在本机，也可以连接其他屏幕遥控播放。',
    },
    docs: {
        path: '/docs',
        title: 'Docs: URL reference · 大字屏',
        description: 'Every BIGWORDS URL parameter: formatting, fonts, size, colors, animations, slides, countdowns, QR codes, images and self-hosting.',
        lang: 'en',
    },
    effects: {
        path: '/effects',
        title: '效果展厅 — 15 种全屏大字效果 | 大字屏',
        description: '15 种全屏大字效果真实渲染试看：滚动字幕、打字机、彩虹、闪烁、谢幕……手机/平板/PC/电视四种设备预览，调好文字、颜色和动效，一键全屏播放或扫码带走。接机、应援、直播、店铺 Wi-Fi 都用得上。',
    },
    ...EFFECT_PAGES,
};
/** Served with status 404 for unknown paths. Not indexed and not in the sitemap. */
export const NOT_FOUND = {
    title: 'Page not found · 大字屏',
    description: 'There is no page at this address.',
};
