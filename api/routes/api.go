package routes

import (
	"go.laravel.com/config"
	"go.laravel.com/routing"

	"app/handlers/admin"
	"app/handlers/alertfeedback"
	"app/handlers/alerts"
	"app/handlers/emailchange"
	"app/handlers/emailverification"
	"app/handlers/export"
	"app/handlers/health"
	"app/handlers/login"
	"app/handlers/logout"
	"app/handlers/maparea"
	"app/handlers/mapimagery"
	"app/handlers/me"
	"app/handlers/othersessions"
	"app/handlers/paddlewebhook"
	"app/handlers/parcelcheck"
	"app/handlers/parcelimport"
	"app/handlers/parcels"
	"app/handlers/password"
	"app/handlers/passwordreset"
	"app/handlers/places"
	"app/handlers/plan"
	"app/handlers/refresh"
	"app/handlers/registration"
	"app/handlers/sessions"
	"app/models"
)

// API su rute iz contracts/openapi.yaml, pod /v1 (APIPrefix).
func API(route *routing.Router, cfg *config.Config) {
	route.Get("/health", health.Show)

	route.Post("/auth/register", registration.Store)
	route.Post("/auth/login", login.Store)
	route.Post("/auth/refresh", refresh.Store)
	route.Post("/auth/password/forgot", passwordreset.Store)
	route.Post("/auth/password/reset", passwordreset.Update)
	route.Post("/auth/email/verify", emailverification.Update)

	route.Post("/webhooks/paddle", paddlewebhook.Store)

	route.Get("/plans", plan.Index)

	route.Middleware(authenticate{}).Group(func(route *routing.Router) {
		route.Post("/auth/logout", logout.Store)
		route.Get("/me", me.Show)
		route.Get("/map/area", maparea.Show)
		route.Get("/map/imagery", mapimagery.Show)
		route.Middleware(admin.Require(models.ReadOverview)).Group(func(route *routing.Router) {
			route.Get("/admin/overview", admin.Overview)
		})
		route.Middleware(admin.Require(models.ReadUsers)).Group(func(route *routing.Router) {
			route.Get("/admin/users", admin.Users)
			route.Get("/admin/users/{userId}", admin.User)
		})
		route.Middleware(admin.Require(models.ReadSubscriptions)).Group(func(route *routing.Router) {
			route.Get("/admin/subscriptions", admin.Subscriptions)
			route.Get("/admin/subscriptions/{subscriptionId}", admin.Subscription)
		})
		route.Middleware(admin.Require(models.ReadAudit)).Group(func(route *routing.Router) {
			route.Get("/admin/audit-log", admin.AuditLog)
		})
		route.Middleware(admin.Require(models.RevokeSessions)).Group(func(route *routing.Router) {
			route.Delete("/admin/users/{userId}/sessions", admin.Revoke)
		})
		route.Middleware(admin.Require("")).Group(func(route *routing.Router) {
			route.Put("/admin/users/{userId}/access", admin.Update)
		})
		route.Patch("/me", me.Update)
		route.Delete("/me", me.Destroy)
		route.Put("/me/password", password.Update)
		route.Put("/me/email", emailchange.Update)
		route.Post("/me/email/verification", emailverification.Store)
		route.Get("/me/sessions", sessions.Index)
		route.Delete("/me/sessions", othersessions.Destroy)
		route.Delete("/me/sessions/{sessionId}", sessions.Destroy)
		route.Get("/me/plan", plan.Show)
		route.Get("/me/export", export.Show)

		route.Get("/parcels", parcels.Index)
		route.Post("/parcels", parcels.Store)
		route.Post("/parcels/import", parcelimport.Store)
		route.Get("/parcels/{parcelId}", parcels.Show)
		route.Patch("/parcels/{parcelId}", parcels.Update)
		route.Delete("/parcels/{parcelId}", parcels.Destroy)
		route.Get("/parcels/{parcelId}/check", parcelcheck.Show)

		route.Get("/places", places.Index)

		route.Get("/alerts", alerts.Index)
		route.Get("/alerts/{alertId}", alerts.Show)
		route.Put("/alerts/{alertId}/feedback", alertfeedback.Update)
	})
}
