export default {
  build: { target: "es2022" },
  server: {
    fs: {
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem}",
        "**/.git/**",
        "**/.data/**",
        "**/*.db*",
      ],
    },
  },
};
