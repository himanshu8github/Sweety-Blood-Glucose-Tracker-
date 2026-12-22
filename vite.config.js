import "dotenv/config";
export default {
  server: {
    proxy: { "/api": "http://localhost:" + (process.env.PORT || 3000) },
  },
};
