package main

import (
	_ "embed"
	"html"
	"log"
	"net/http"
	"strings"

	"github.com/starfederation/datastar-go/datastar"
)

//go:embed integrations.go
var integrationsSource string

func handlerSource(slug string) string {
	_, region, ok := strings.Cut(integrationsSource, "// region "+slug+"\n")
	if !ok {
		return ""
	}
	region, _, _ = strings.Cut(region, "// endregion")
	return strings.TrimSpace(region)
}

// region datastar
func saveDatastar(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 256<<10)
	var signals struct {
		Body string `json:"body"`
	}
	if err := datastar.ReadSignals(r, &signals); err != nil {
		http.Error(w, "Invalid signals", http.StatusBadRequest)
		return
	}

	sse := datastar.NewSSE(w, r)
	if err := sse.PatchElements(`<div id="datastar-output" class="result" role="status">` + markdownResult(signals.Body) + `</div>`); err != nil {
		log.Printf("patch Markdown: %v", err)
	}
}

// endregion

// region htmx
func saveHtmx(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 256<<10)
	if err := r.ParseForm(); err != nil {
		http.Error(w, "Invalid form", http.StatusBadRequest)
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	_, _ = w.Write([]byte(markdownResult(r.PostForm.Get("body"))))
}

// endregion

// region result
func markdownResult(markdown string) string {
	return `<p>Markdown received.</p><pre class="output"><code>` + html.EscapeString(markdown) + `</code></pre>`
}

// endregion
