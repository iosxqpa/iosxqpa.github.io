// 发视频的平台：首页「视频」那一节、页脚和页头的图标都从这里取。
// icon 对应 src/assets/icons/socials/<icon>.svg；tone 是图标后面那块色片的颜色（theme.css 的变量）
export type Channel = {
  icon: string;
  url: string;
  name: string;
  desc: string;
  tone: string;
  en: { name: string; desc: string };
};

export const CHANNELS: Channel[] = [
  {
    icon: "bilibili",
    url: "https://space.bilibili.com/3747573898676724",
    name: "B 站",
    desc: "每期的完整视频，中文讲解，中英字幕",
    tone: "var(--band-0)",
    en: {
      name: "Bilibili",
      desc: "Full episodes, narrated in Chinese with Chinese and English subtitles",
    },
  },
  {
    icon: "youtube",
    url: "https://www.youtube.com/@xqpali",
    name: "YouTube",
    desc: "同样的视频，在国外看更方便",
    tone: "var(--tomato)",
    en: {
      name: "YouTube",
      desc: "The same episodes, easier to reach outside China",
    },
  },
];
