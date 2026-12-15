// Data copied from xtext-website/_config.yml and
// xtext-website/_includes/documentation-menu.md for the client-side prototype.

export const site = {
  title: "Xtext - Language Engineering Framework",
  url: "https://eclipse.dev",
  baseurl: "/Xtext",
  "edit-repo": "https://github.com/eclipse/xtext-website/edit/published/xtext-website/",
  summary:
    "The website of Eclipse Xtext, an open-source framework for development of programming languages and domain-specific languages",
  latestReleaseTitle: "Xtext 2.45.0 Release Notes",
  src: {
    xtext: "https://github.com/eclipse-xtext/xtext/blob/main",
    mwe: "https://github.com/eclipse-mwe/mwe/blob/master",
    emf: "https://git.eclipse.org/r/plugins/gitiles/emf/org.eclipse.emf/+/refs/tags/R2_20_0"
  },
  javadoc: {
    "eclipse-platform": "https://help.eclipse.org/luna/topic/org.eclipse.platform.doc.isv/reference/api",
    "eclipse-jdt": "https://help.eclipse.org/luna/topic/org.eclipse.jdt.doc.isv/reference/api",
    java: "https://docs.oracle.com/javase/11/docs/api",
    javaee: "https://docs.oracle.com/javaee/7/api",
    junit: "https://junit.org/junit4/javadoc/4.13",
    guice: "https://google.github.io/guice/api-docs/latest/javadoc"
  }
};

export const cssFiles = [
  "bootstrap.css",
  "bootstrap-responsive.css",
  "shield-responsive.css",
  "fonts.css",
  "prettyPhoto.css",
  "prettify.css",
  "style.css",
  "coverflow.css"
];

export const staticPages = {
  home: { path: "index.html", title: "Language Engineering Made Easy!" },
  download: { path: "download.html", title: "Download" },
  community: { path: "community.html", title: "Community" }
};

export const sitePathRoutes = {
  "index.html": "?page=home",
  "download.html": "?page=download",
  "community.html": "?page=community",
  "documentation/index.html": "?file=index.html",
  "documentation/": "?file=index.html",
  "documentation.html": "?file=index.html",
  "releasenotes.html": "?page=releasenotes"
};

export const unsupportedPages = {
  releasenotes: "Release Notes"
};

export const docsMenu = [
  {
    part: "Getting Started",
    items: [
      { file: "102_domainmodelwalkthrough.md", title: "15 Minutes Tutorial" },
      { file: "103_domainmodelnextsteps.md", title: "15 Minutes Tutorial - Extended" },
      { file: "104_jvmdomainmodel.md", title: "Five simple steps to your JVM language" }
    ]
  },
  {
    part: "Reference Documentation",
    items: [
      { file: "301_grammarlanguage.md", title: "The Grammar Language" },
      { file: "302_configuration.md", title: "Configuration" },
      { file: "303_runtime_concepts.md", title: "Language Implementation" },
      { file: "305_xbase.md", title: "Integration with Java" },
      { file: "307_special_languages.md", title: "Typical Language Configurations" },
      { file: "308_emf_integration.md", title: "Integration with EMF" },
      { file: "310_eclipse_support.md", title: "Eclipse Support" },
      { file: "340_lsp_support.md", title: "LSP Support" },
      { file: "350_continuous_integration.md", title: "Continuous Integration" }
    ]
  }
];

// Maps the public/Jekyll .html page names to their Markdown/HTML sources.
export const docSources = {
  "index.html": "index.html",
  "102_domainmodelwalkthrough.html": "102_domainmodelwalkthrough.md",
  "103_domainmodelnextsteps.html": "103_domainmodelnextsteps.md",
  "104_jvmdomainmodel.html": "104_jvmdomainmodel.md",
  "301_grammarlanguage.html": "301_grammarlanguage.md",
  "302_configuration.html": "302_configuration.md",
  "303_runtime_concepts.html": "303_runtime_concepts.md",
  "304_ide_concepts.html": "304_ide_concepts.html",
  "305_xbase.html": "305_xbase.md",
  "307_special_languages.html": "307_special_languages.md",
  "308_emf_integration.html": "308_emf_integration.md",
  "310_eclipse_support.html": "310_eclipse_support.md",
  "340_lsp_support.html": "340_lsp_support.md",
  "350_continuous_integration.html": "350_continuous_integration.md"
};

const docFileValues = new Set(Object.values(docSources));

export function resolveDocFile(name) {
  if (Object.prototype.hasOwnProperty.call(docSources, name)) {
    return docSources[name];
  }
  if (docFileValues.has(name)) {
    return name;
  }
  return null;
}
