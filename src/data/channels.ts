// 发视频的平台：首页「视频」那一组和页脚的图标都从这里取。
// icon 对应 src/assets/icons/socials/<icon>.svg
export type Channel = {
  icon: string;
  url: string;
  name: string;
  desc: string;
};

export const CHANNELS: Channel[] = [
  {
    icon: "bilibili",
    url: "https://space.bilibili.com/3747573898676724",
    name: "B 站",
    desc: "中文讲解，中英字幕",
  },
  {
    icon: "youtube",
    url: "https://www.youtube.com/@xqpali",
    name: "YouTube",
    desc: "同样的视频",
  },
];
