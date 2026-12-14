const isServe = process.env.ELEVENTY_RUN_MODE === "serve";
const baseurl = process.env.ELEVENTY_BASEURL ?? (isServe ? "" : "/Xtext/xtend");

export default {
  title: "Xtend - Modernized Java",
  url: "https://eclipse.dev",
  baseurl,
  email: "sven.efftinge@typefox.io",
  description: "Xtend is a flexible and expressive dialect of Java, which compiles into readable Java 5 compatible source code. You can use any existing Java library seamlessly. The compiled output is readable and pretty-printed, and tends to run as fast as the equivalent handwritten Java code.",
  twitter_username: "xtendlang",
  github_username: "xtext",
  src: {
    xtext: "https://github.com/eclipse-xtext/xtext/tree/main"
  },
  javadoc: {
    java: "https://docs.oracle.com/javase/11/docs/api",
    guava: "https://guava.dev/releases/30.1-jre/api/docs/"
  },
  "edit-repo": "https://github.com/eclipse-xtext/xtext-website/edit/main/xtend-website/"
};
