package main

import (
	_ "embed"
	"errors"
	"io"
	"log"
	"net/http"
	"strings"

	"github.com/starfederation/datastar-go/datastar"
	"github.com/yuin/goldmark"
	"github.com/yuin/goldmark/extension"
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

	result, err := markdownResult(signals.Body)
	if err != nil {
		http.Error(w, "Could not render Markdown", http.StatusInternalServerError)
		return
	}

	sse := datastar.NewSSE(w, r)
	if err := sse.PatchElements(`<div id="datastar-output" class="result" role="status">` + result + `</div>`); err != nil {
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
	result, err := markdownResult(r.PostForm.Get("body"))
	if err != nil {
		http.Error(w, "Could not render Markdown", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	_, _ = io.WriteString(w, result)
}

// endregion

func renderDemoMarkdown(w http.ResponseWriter, r *http.Request) {
	markdown, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 256<<10))
	if err != nil {
		var tooLarge *http.MaxBytesError
		if errors.As(err, &tooLarge) {
			http.Error(w, "Markdown is too large", http.StatusRequestEntityTooLarge)
		} else {
			http.Error(w, "Could not read Markdown", http.StatusBadRequest)
		}
		return
	}

	result, err := markdownResult(string(markdown))
	if err != nil {
		http.Error(w, "Could not render Markdown", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	_, _ = io.WriteString(w, result)
}

// region result
// Goldmark's default HTML renderer omits raw HTML and unsafe link destinations.
var markdownRenderer = goldmark.New(goldmark.WithExtensions(extension.Strikethrough))

func markdownResult(markdown string) (string, error) {
	var rendered strings.Builder
	if err := markdownRenderer.Convert([]byte(markdown), &rendered); err != nil {
		return "", err
	}
	return rendered.String(), nil
}

// endregion
