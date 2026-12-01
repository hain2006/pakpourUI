
import { defineConfig } from "vite";

export default defineConfig({
    appType: "mpa",
    plugins: [
        {
            name: "pakpour-route-normalizer",
            enforce: "pre",
            configureServer(server) {
                console.log("PAKPOUR VITE PLUGIN LOADED");
                server.middlewares.use((req, res, next) => {
                    const pathname = req.url?.split("?")[0];

                    if (pathname === "/counter") {
                        res.statusCode = 308;
                        res.setHeader("Location", "/counter/");
                        res.end();
                        return;
                    }

                    next();
                });
            }
        }
    ]
});
