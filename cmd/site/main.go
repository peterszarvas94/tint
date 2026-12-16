package main

import (
	"flag"
	"log"
	"net/http"
	"strings"
	"time"
)

// The development API needs no site build.
var site http.Handler
var basePath string

func redirect(mux *http.ServeMux, from, to string) {
	for _, pattern := range []string{from, from + "/{$}"} {
		mux.HandleFunc("GET "+pattern, func(w http.ResponseWriter, r *http.Request) {
			target := basePath + to
			if r.URL.RawQuery != "" {
				target += "?" + r.URL.RawQuery
			}
			http.Redirect(w, r, target, http.StatusFound)
		})
	}
}

func main() {
	addr := flag.String("addr", ":4383", "HTTP listen address")
	flag.Parse()
	basePath = strings.TrimRight(basePath, "/")
	mux := http.NewServeMux()
	redirect(mux, "/docs", "/docs/install")
	redirect(mux, "/reference", "/docs/attributes")
	redirect(mux, "/examples", "/examples/basic")
	redirect(mux, "/demos", "/demos/script-tag")
	redirect(mux, "/docs/values", "/docs/content")
	for _, slug := range []string{"script-tag", "datastar", "htmx", "alpine"} {
		redirect(mux, "/examples/"+slug, "/demos/"+slug)
	}
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusNoContent)
	})
	if site != nil {
		mux.Handle("GET /", site)
	}
	images := newImageStore()
	protection := http.NewCrossOriginProtection()
	mux.Handle("POST /api/demos/session", protection.Handler(http.HandlerFunc(images.start)))
	mux.Handle("POST /api/demos/session/{session}/end", protection.Handler(http.HandlerFunc(images.end)))
	mux.Handle("POST /api/upload", protection.Handler(http.HandlerFunc(images.upload)))
	mux.HandleFunc("GET /uploads/{id}", images.serve)
	mux.HandleFunc("POST /api/demos/render", renderDemoMarkdown)
	mux.HandleFunc("POST /api/datastar/save", saveDatastar)
	mux.HandleFunc("POST /api/htmx/save", saveHtmx)

	log.Printf("Tint site listening on %s", *addr)
	// Accept the public path in previews and the stripped path from Traefik.
	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if basePath == "/tint" && r.Host == "tint.peterszarvas.hu" {
			http.Redirect(w, r, "https://hypernova.studio"+basePath+r.URL.RequestURI(), http.StatusPermanentRedirect)
			return
		}
		if basePath != "" && (r.URL.Path == basePath || strings.HasPrefix(r.URL.Path, basePath+"/")) {
			r.URL.Path = "/" + strings.TrimPrefix(strings.TrimPrefix(r.URL.Path, basePath), "/")
			r.URL.RawPath = ""
		}
		mux.ServeHTTP(w, r)
	})
	log.Fatal((&http.Server{Addr: *addr, Handler: handler, ReadHeaderTimeout: 5 * time.Second}).ListenAndServe())
}
