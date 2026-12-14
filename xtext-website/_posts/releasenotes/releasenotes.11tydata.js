const pad = (value) => String(value).padStart(2, "0");

// Jekyll's default post permalink: /:categories/:year/:month/:day/:title.html
export default {
  eleventyComputed: {
    permalink: (data) => {
      const date = data.page.date;
      const slug = data.page.fileSlug;
      if (!(date instanceof Date) || Number.isNaN(date.valueOf()) || !slug) {
        return `${data.page.filePathStem}.html`;
      }
      return `/releasenotes/${date.getUTCFullYear()}/${pad(date.getUTCMonth() + 1)}/${pad(
        date.getUTCDate()
      )}/${slug}.html`;
    },
  },
};
