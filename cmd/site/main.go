package main

import (
	"flag"
	"log"
	"net/http"
	"time"
)

// The development API needs no site build.
var site http.Handler

func redirect(mux *http.ServeMux, from, to string) {
	for _, pattern := range []string{from, from + "/{$}"} {
		mux.HandleFunc("GET "+pattern, func(w http.ResponseWriter, r *http.Request) {
			target := to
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
	log.Fatal((&http.Server{Addr: *addr, Handler: mux, ReadHeaderTimeout: 5 * time.Second}).ListenAndServe())
}
