// 首页「用到的工具」和页脚的链接。改名字、说明、地址都在这里
export type Tool = {
  name: string;
  url: string;
  desc: string;
  /** 源码仓库，有的话名字后面多一个「GitHub」链接 */
  github?: string;
};

export const TOOLS: Tool[] = [
  {
    name: "KXBuild",
    url: "https://www.kxbuild.net/",
    github: "https://github.com/kxbuild",
    desc: "VS Code 插件，在 Windows、Linux 上编译、调试 iOS App，装进 iPhone",
  },
  {
    name: "开心上架 AppUploader",
    url: "https://www.appuploader.net/",
    desc: "不用 Mac 申请 iOS 证书、生成描述文件，把 ipa 传上 App Store",
  },
  {
    name: "iOS 开发工具集",
    url: "https://www.kxdang.com/",
    desc: "上架、调试、混淆加密等 iOS 开发工具的合集",
  },
];
