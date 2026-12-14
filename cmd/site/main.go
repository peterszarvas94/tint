package main

import (
	"bytes"
	"encoding/json"
	"flag"
	"html/template"
	"log"
	"net/http"
	"os"
	"strings"
	"time"
)

type page struct {
	Slug, Title, Group, Description, Stack string
}

var guide = []page{
	{Slug: "install", Title: "Installation", Group: "Getting started"},
	{Slug: "usage", Title: "First editor", Group: "Getting started"},
	{Slug: "setup", Title: "Configuration", Group: "Getting started"},
	{Slug: "plugins", Title: "Plugins", Group: "Features"},
	{Slug: "content", Title: "Content", Group: "Features"},
	{Slug: "uploads", Title: "Image uploads", Group: "Features"},
	{Slug: "forms", Title: "Forms & validation", Group: "Features"},
	{Slug: "toolbar", Title: "Toolbar", Group: "Features"},
	{Slug: "shortcuts", Title: "Keyboard shortcuts", Group: "Features"},
	{Slug: "mobile", Title: "Mobile editing", Group: "Features"},
	{Slug: "styling", Title: "Styling & themes", Group: "Features"},
	{Slug: "events", Title: "Events", Group: "Features"},
	{Slug: "integrations", Title: "Framework integrations", Group: "Integration"},
	{Slug: "browsers", Title: "Browser support", Group: "Integration"},
	{Slug: "credits", Title: "Credits & licenses", Group: "About"},
}

var reference = []page{
	{Slug: "attributes", Title: "Attributes"},
	{Slug: "api", Title: "JavaScript API"},
	{Slug: "commands", Title: "Commands"},
}

var referenceSections = map[string][]navItem{
	"attributes": {
		{Title: "value", Href: "#attr-value"},
		{Title: "name", Href: "#attr-name"},
		{Title: "form", Href: "#attr-form"},
		{Title: "required", Href: "#attr-required"},
		{Title: "readonly", Href: "#attr-readonly"},
		{Title: "disabled", Href: "#attr-disabled"},
		{Title: "toolbar", Href: "#attr-toolbar"},
		{Title: "plugins", Href: "#attr-plugins"},
		{Title: "bubble-menu", Href: "#attr-bubble-menu"},
		{Title: "shortcuts", Href: "#attr-shortcuts"},
		{Title: "theme", Href: "#attr-theme"},
		{Title: "rows", Href: "#attr-rows"},
		{Title: "placeholder", Href: "#attr-placeholder"},
		{Title: "mobile-fullscreen", Href: "#attr-mobile-fullscreen"},
	},
	"api": {
		{Title: "Editor properties", Href: "#properties"},
		{Title: "Editor methods", Href: "#methods"},
		{Title: "Setup", Href: "#setup"},
		{Title: "Plugin APIs", Href: "#plugins"},
		{Title: "Translations", Href: "#translations"},
		{Title: "Events", Href: "#events"},
		{Title: "Package export", Href: "#package"},
	},
	"commands": {
		{Title: "Command list", Href: "#list"},
		{Title: "Running commands", Href: "#running"},
		{Title: "Keyboard shortcuts", Href: "#shortcuts"},
	},
}

var examples = []page{
	{Slug: "basic", Title: "Basic editor", Description: "The smallest setup: one element with an initial Markdown value."},
	{Slug: "form", Title: "Inside a form", Description: "The editor is form-associated: name, required, FormData and reset work like a native field."},
	{Slug: "api", Title: "JavaScript API", Description: "Read a selection and run commands from your own controls."},
	{Slug: "plugins", Title: "Built-in plugins", Description: "Select text to format it, search the draft or switch plugins on and off."},
	{Slug: "setup", Title: "Custom controls", Description: "Use a custom button, shortcut and status message to review a draft."},
	{Slug: "labels", Title: "Translated editor", Description: "Hungarian labels for the editor and a custom signature command."},
	{Slug: "theme", Title: "Custom theme", Description: "Restyle the editor with --te-* CSS custom properties."},
	{Slug: "toolbar", Title: "Toolbar layout", Description: "Pick the toolbar buttons and arrange them into groups."},
	{Slug: "readonly", Title: "Readonly source", Description: "Offer selectable Markdown without editing controls."},
	{Slug: "comment", Title: "Comment composer", Description: "A compact Markdown toolbar, character limit, and server-rendered preview."},
}

var demos = []page{
	{Slug: "script-tag", Title: "Script tag", Stack: "Script tag", Description: "Load Tint with one script tag and save a draft from a plain HTML form."},
	{Slug: "datastar", Title: "Datastar", Stack: "Datastar + Go", Description: "Submit Markdown with POST and receive the result over SSE."},
	{Slug: "htmx", Title: "htmx", Stack: "htmx + Go", Description: "Post the editor like any form field and swap in the server’s response."},
	{Slug: "alpine", Title: "Alpine.js", Stack: "Alpine.js", Description: "Bind the Markdown both ways with x-model."},
}

type navItem struct {
	Href, Title string
	Current     bool
}

type navGroup struct {
	Name  string
	Page  *navItem
	Items []navItem
}

type pageData struct {
	Active, Section, Title, Heading, Slug string
	Nav                                   []navGroup
	Prev, Next                            *navItem
	Doc                                   template.HTML
	Example                               *example
}

type example struct {
	page
	HTML                   template.HTML
	Source, Client, Server string
}

func render(w http.ResponseWriter, view *template.Template, name string, data pageData) {
	var buf bytes.Buffer
	if err := view.ExecuteTemplate(&buf, name, data); err != nil {
		log.Printf("render %s: %v", name, err)
		http.Error(w, "Page could not be rendered", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	_, _ = buf.WriteTo(w)
}

func navLink(base string, item page, current string) navItem {
	return navItem{Href: base + "/" + item.Slug, Title: item.Title, Current: item.Slug == current}
}

func groupedNav(base string, items []page, group, current string) []navGroup {
	var groups []navGroup
	for _, item := range items {
		name := item.Group
		if name == "" {
			name = group
		}
		if len(groups) == 0 || groups[len(groups)-1].Name != name {
			groups = append(groups, navGroup{Name: name})
		}
		last := &groups[len(groups)-1]
		last.Items = append(last.Items, navLink(base, item, current))
	}
	return groups
}

func pager(data *pageData, base string, items []page, index int) {
	if index > 0 {
		item := navLink(base, items[index-1], "")
		data.Prev = &item
	}
	if index+1 < len(items) {
		item := navLink(base, items[index+1], "")
		data.Next = &item
	}
}

func docHandler(view *template.Template) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		slug := r.PathValue("slug")
		for _, section := range []struct {
			name, active string
			items        []page
		}{
			{"Guide", "guide", guide},
			{"Reference", "reference", reference},
		} {
			for i, item := range section.items {
				if item.Slug != slug {
					continue
				}
				data := pageData{Active: section.active, Section: section.name, Title: item.Title + " · " + section.name, Heading: item.Title, Slug: slug}
				if section.active == "reference" {
					for _, ref := range reference {
						link := navLink("/docs", ref, slug)
						group := navGroup{Page: &link}
						for _, anchor := range referenceSections[ref.Slug] {
							anchor.Href = link.Href + anchor.Href
							group.Items = append(group.Items, anchor)
						}
						data.Nav = append(data.Nav, group)
					}
				} else {
					data.Nav = groupedNav("/docs", guide, "", slug)
				}
				var body bytes.Buffer
				if err := view.ExecuteTemplate(&body, "doc/"+slug, data); err != nil {
					log.Print(err)
					http.Error(w, "Page could not be rendered", http.StatusInternalServerError)
					return
				}
				data.Doc = template.HTML(body.String()) // Rendered from checked-in templates.
				pager(&data, "/docs", section.items, i)
				render(w, view, "docs", data)
				return
			}
		}
		http.NotFound(w, r)
	}
}

func exampleHandler(view *template.Template, live bool) http.HandlerFunc {
	base, active, items := "/examples", "examples", examples
	if live {
		base, active, items = "/demos", "demo", demos
	}
	return func(w http.ResponseWriter, r *http.Request) {
		slug := r.PathValue("slug")
		for i, item := range items {
			if item.Slug != slug {
				continue
			}
			data := pageData{Active: active, Section: "Examples", Title: item.Title + " · Examples", Heading: item.Title, Slug: slug}
			exampleSlug, demoSlug := slug, ""
			if live {
				exampleSlug, demoSlug = "", slug
				data.Title = item.Title + " · Demos"
			}
			data.Nav = append(groupedNav("/examples", examples, "Examples", exampleSlug), groupedNav("/demos", demos, "Framework demos", demoSlug)...)
			pager(&data, base, items, i)

			source, err := os.ReadFile("site/pages" + base + "/" + slug + ".html")
			if err != nil {
				log.Print(err)
				http.Error(w, "Example could not be loaded", http.StatusInternalServerError)
				return
			}
			current := &example{page: item, Source: strings.TrimSpace(string(source))}
			if slug == "comment" || slug == "labels" || slug == "plugins" || slug == "setup" || slug == "theme" {
				current.HTML = template.HTML(current.Source)
			}
			if live {
				current.HTML = template.HTML(current.Source) // Only the checked-in demos listed above.
				if source := handlerSource(slug); source != "" {
					current.Server = source + "\n\n" + handlerSource("result")
				}
				if slug == "script-tag" {
					client, err := os.ReadFile("site/demo.js")
					if err != nil {
						log.Print(err)
						http.Error(w, "Example script could not be loaded", http.StatusInternalServerError)
						return
					}
					current.Client = strings.TrimSpace(string(client))
				}
			}
			data.Example = current
			render(w, view, strings.TrimPrefix(base, "/"), data)
			return
		}
		if !live {
			for _, demo := range demos {
				if demo.Slug == slug {
					http.Redirect(w, r, "/demos/"+slug, http.StatusFound)
					return
				}
			}
		}
		http.NotFound(w, r)
	}
}

func redirect(mux *http.ServeMux, from, to string) {
	mux.HandleFunc("GET "+from, func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, to, http.StatusFound)
	})
}

func main() {
	addr := flag.String("addr", ":4383", "HTTP listen address")
	flag.Parse()
	source, err := os.ReadFile("site/api.json")
	if err != nil {
		log.Fatal(err)
	}
	var api map[string][]struct{ Name, Description string }
	if err := json.Unmarshal(source, &api); err != nil {
		log.Fatal(err)
	}
	uploads, err := os.ReadFile("site/uploads.js")
	if err != nil {
		log.Fatal(err)
	}
	view := template.Must(template.New("site").Funcs(template.FuncMap{
		"formatSnippet": formatSnippet,
		"api":           func() any { return api },
		"uploadScript":  func() string { return strings.TrimSpace(string(uploads)) },
	}).ParseGlob("site/pages/*.html"))
	mux := http.NewServeMux()
	mux.HandleFunc("GET /{$}", func(w http.ResponseWriter, _ *http.Request) { render(w, view, "home", pageData{}) })
	mux.HandleFunc("GET /tint-editor.js", func(w http.ResponseWriter, r *http.Request) { http.ServeFile(w, r, "tint-editor.js") })
	mux.HandleFunc("GET /tint-editor.iife.js", func(w http.ResponseWriter, r *http.Request) { http.ServeFile(w, r, "tint-editor.iife.js") })
	mux.HandleFunc("GET /sample", func(w http.ResponseWriter, r *http.Request) { http.ServeFile(w, r, "index.html") })
	for name, file := range map[string]string{
		"markdown-actions": "src/vendor/markdown-actions/LICENSE",
		"vanilia":          "site/LICENSE-vanilia",
		"datastar":         "site/vendor/LICENSE-datastar",
	} {
		mux.HandleFunc("GET /licenses/"+name+".txt", func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "text/plain; charset=utf-8")
			http.ServeFile(w, r, file)
		})
	}
	for _, file := range []string{"shared/site.css", "tint.css", "site.js", "tabs.js", "demo.js", "demos.js", "uploads.js", "tint.svg", "vendor/datastar.js"} {
		mux.HandleFunc("GET /site/"+file, func(w http.ResponseWriter, r *http.Request) { http.ServeFile(w, r, "site/"+file) })
	}
	for _, section := range [][2]string{{"/docs", "/docs/install"}, {"/reference", "/docs/attributes"}, {"/examples", "/examples/basic"}, {"/demos", "/demos/script-tag"}} {
		redirect(mux, section[0], section[1])
		redirect(mux, section[0]+"/{$}", section[1])
	}
	redirect(mux, "/docs/values", "/docs/content")
	mux.HandleFunc("GET /docs/{slug}", docHandler(view))
	mux.HandleFunc("GET /examples/{slug}", exampleHandler(view, false))
	mux.HandleFunc("GET /demos/{slug}", exampleHandler(view, true))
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
