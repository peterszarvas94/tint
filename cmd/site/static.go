//go:build embedded

package main

import (
	"embed"
	"io"
	"net/http"
	"path"
	"strings"
	"time"
)

//go:embed all:webdist
var output embed.FS

//go:embed webdist/404.html
var notFound string

func init() {
	site = http.HandlerFunc(serveDocs)
}

func serveDocs(w http.ResponseWriter, r *http.Request) {
	name := strings.TrimPrefix(r.URL.Path, "/")
	w.Header().Set("Cache-Control", "no-cache")

	// Try exact assets, then directory indexes for both /guide and /guide/.
	if !strings.HasSuffix(name, "/") && name != "" && serveFile(w, r, name) {
		return
	}
	if serveFile(w, r, path.Join(name, "index.html")) {
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.WriteHeader(http.StatusNotFound)
	io.WriteString(w, notFound)
}

func serveFile(w http.ResponseWriter, r *http.Request, name string) bool {
	file, err := output.Open("webdist/" + name)
	if err != nil {
		return false
	}
	defer file.Close()
	// Embedded files implement io.Seeker; directories don't.
	content, ok := file.(io.ReadSeeker)
	if !ok {
		return false
	}
	if strings.HasPrefix(name, "_astro/") || strings.HasPrefix(name, "pagefind/fragment/") ||
		strings.HasPrefix(name, "pagefind/index/") || strings.HasSuffix(name, ".pf_meta") {
		w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	}
	switch path.Ext(name) {
	case ".pf_fragment", ".pf_index", ".pf_meta", ".pagefind":
		w.Header().Set("Content-Type", "application/octet-stream")
	case ".wasm":
		w.Header().Set("Content-Type", "application/wasm")
	}
	http.ServeContent(w, r, name, time.Time{}, content)
	return true
}
