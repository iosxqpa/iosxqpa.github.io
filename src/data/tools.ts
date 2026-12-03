// 首页「iOS 开发工具」那一组。改名字、说明、地址都在这里
export type Tool = {
  name: string;
  url: string;
  desc: string;
  /** 源码仓库，有的话名字后面多一个「GitHub」小链接 */
  github?: string;
  /** 邀请注册：在这个工具下面多一行，写邀请码和说明，整行链到邀请链接 */
  invite?: { url: string; code: string; desc: string };
};

export const TOOLS: Tool[] = [
  {
    name: "KXBuild",
    url: "https://www.kxbuild.net/",
    github: "https://github.com/kxbuild",
    desc: "VS Code 插件，在 Windows、Linux 上编译、调试 iOS App",
    invite: {
      url: "https://www.kxbuild.net/invite?inviteCode=NLEHWAP3",
      code: "NLEHWAP3",
      desc: "用这个链接注册免费用 30 天（直接装是 7 天），注册 7 天内购买多送 3 个月；注册后你也有自己的邀请链接，推广给别人能拿好友首单 10% 的佣金",
    },
  },
  {
    name: "开心上架 AppUploader",
    url: "https://www.appuploader.net/",
    desc: "不用 Mac 申请证书、上传 App Store",
  },
  {
    name: "iOS 开发工具集",
    url: "https://www.kxdang.com/",
    desc: "上架、调试、混淆加密的工具合集",
  },
];
