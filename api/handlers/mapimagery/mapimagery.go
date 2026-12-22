// Package mapimagery daje klijentu oštru satelitsku podlogu mape (docs/satelitska-podloga.md).
package mapimagery

import (
	"net/url"

	"go.laravel.com/web"

	"app/services"
)

// Esri World Imagery. Tekst navoda je iz njihovog opisa stila arcgis/imagery/standard, a
// „Powered by Esri” traže posebno. Za Srbiju slike postoje do uvećanja 18; na 19 je odgovor 404.
const (
	esriTiles       = "https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?token="
	esriAttribution = "Powered by Esri | Source: Esri, Vantor, GeoEye, Earthstar Geographics, CNES/Airbus DS, USDA, USGS, AeroGRID, IGN, and the GIS User Community"
)

// Imagery je MapImagery iz ugovora.
type Imagery struct {
	Tiles          string `json:"tiles"`
	TileSize       int    `json:"tile_size"`
	MaxZoom        int    `json:"max_zoom"`
	Attribution    string `json:"attribution"`
	AttributionURL string `json:"attribution_url"`
	DrawingAllowed bool   `json:"drawing_allowed"`
}

// Show: podloga, ili null kad ključ nije podešen (ugovor: getMapImagery). Pločice pregledač uzima
// direktno od Esri-ja: njihov ugovor ne dozvoljava da ih API prosleđuje ili čuva.
func Show(r *web.Request) *web.Response {
	config := services.From(r).Imagery
	var imagery *Imagery
	if config.EsriKey != "" {
		imagery = &Imagery{
			Tiles: esriTiles + url.QueryEscape(config.EsriKey), TileSize: 256, MaxZoom: 18,
			Attribution: esriAttribution, AttributionURL: "https://www.esri.com",
			DrawingAllowed: config.DrawingAllowed,
		}
	}

	return web.JSON(map[string]any{"imagery": imagery}).WithHeader("Cache-Control", "private, no-store")
}
