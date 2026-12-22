// Package admin daje superadministratorima pregled naloga i pretplata.
package admin

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"unicode/utf8"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/web"

	"app/models"
	"app/platform/page"
	"app/platform/problem"
	"app/services"
)

// Bez delegirane dozvole pristup ima samo superadministrator.
type Require string

func (permission Require) Handle(r *web.Request, next web.Next) *web.Response {
	if !r.User[models.User]().Allows(string(permission)) {
		return web.Fail(problem.New(http.StatusForbidden, "forbidden", "Nemaš pristup administraciji"))
	}
	return next(r).WithHeader("Cache-Control", "private, no-store")
}

var invalid = problem.New(http.StatusBadRequest, "bad-request", "Neispravni parametri pregleda")
var missing = problem.New(http.StatusNotFound, "not-found", "Zapis ne postoji")

// Bez upisa u dnevnik ne vraćamo podatke. Upiti pretrage mogu sadržati email pa se ne čuvaju.
func logAccess(r *web.Request, action, target string) error {
	_, err := db.Exec(r, "insert into admin_access_logs(actor_id,action,target_id) values (?,?,nullif(?, '')::uuid)", r.User[models.User]().ID, action, target)
	return err
}

const account = `(admin_access_state(u) || jsonb_build_object(
 'id',u.public_id,'name',u.name,'email',u.email,
 'email_verified',u.email_verified_at is not null,'created_at',u.created_at))`

const valid = `s.status in ('active','grace_period','canceled')
 and s.starts_at <= now() and (s.ends_at is null or s.ends_at > now())`
const renews = `s.status in ('active','grace_period') and s.source not in ('manual','trial')
 and (s.ends_at is null or s.ends_at > now())`
const state = `case when s.ends_at <= now() and s.status<>'refunded' then 'expired' else s.status end`

// Nikad ne šaljemo čitav red iz baze. Google Play kao external_id koristi tajni token.
const subscription = `jsonb_build_object(
 'id',s.public_id,'user',` + account + `,
 'plan_code',p.code,'plan_name',p.name,'source',s.source,'status',` + state + `,
 'renews',` + renews + `,'starts_at',s.starts_at,'ends_at',s.ends_at,
 'external_id',case when s.source <> 'google_play' then s.external_id end,
 'source_event_at',s.source_event_at,'created_at',s.created_at)`
const subscriptionFrom = ` from subscriptions s join users u on u.id=s.user_id join plans p on p.id=s.plan_id `

// Ista funkcija kao za /me/plan, sa potrošnjom za sve naloge u jednom upitu.
const user = `jsonb_build_object('user',` + account + `,
 'last_active_at',(select max(us.last_used_at) from user_sessions us where us.user_id=u.id),'plan',
 (select jsonb_build_object('plan',jsonb_build_object('name',b.plan_name,'code',b.plan_code),
 'limits',jsonb_build_object('parcels',b.max_parcels,'area_ha',b.max_area_ha),
 'monitoring',jsonb_build_object('radar',b.radar,'interval_days',b.monitoring_interval_days),
 'usage',jsonb_build_object('parcels',b.parcels,'area_ha',b.area_ha),
 'source',case when b.source='paddle' then 'web' else b.source end,'ends_at',b.ends_at,
 'renews',coalesce(b.status in ('active','grace_period') and b.source not in ('manual','trial'),false))
 from billing_status(u.id) b))`
const audit = `jsonb_build_object('id',a.public_id,'actor',case when u.id is not null then ` + account + ` end,
 'before',a.access_before,'after',a.access_after,
 'action',a.action,'target_id',a.target_id,'created_at',a.created_at)`

// Zbirovi za pregled, bez podataka o pojedinačnim nalozima. Parcela čeka kad za trenutnu granicu
// nema završeno preuzimanje ili kad je poslednje starije od intervala paketa za više od dana.
const totals = `jsonb_build_object(
 'parcels',(select jsonb_build_object('total',count(*),'area_ha',coalesce(sum(area_ha),0),
   'active',count(*) filter (where monitoring_status='active'),
   'paused',count(*) filter (where monitoring_status='paused')) from parcels),
 'weeks',(select jsonb_agg(jsonb_build_object('start',w.day::date,
   'users',(select count(*) from users where created_at >= w.since and created_at < w.until),
   'parcels',(select count(*) from parcels where created_at >= w.since and created_at < w.until),
   'alerts',(select count(*) from alerts where status='confirmed' and created_at >= w.since and created_at < w.until)
   ) order by w.day)
  from (select day, day at time zone 'Europe/Belgrade' as since,
     (day + interval '7 days') at time zone 'Europe/Belgrade' as until
    from (select date_trunc('week',now() at time zone 'Europe/Belgrade') - make_interval(weeks => n) as day
     from generate_series(0,11) n) d) w),
 'plans',(select jsonb_agg(jsonb_build_object('code',p.code,'name',p.name,'users',coalesce(c.users,0)) order by p.rank)
  from plans p left join (select b.plan_code,count(*) as users
   from users u cross join lateral billing_status(u.id) b group by b.plan_code) c on c.plan_code=p.code),
 'feedback',(select jsonb_build_object('confirmed',count(*) filter (where feedback='confirmed'),
   'own_activity',count(*) filter (where feedback='own_activity'),
   'false_alarm',count(*) filter (where feedback='false_alarm'),
   'unanswered',count(*) filter (where feedback is null)) from alerts where status='confirmed'),
 'monitoring',jsonb_build_object('enabled',?::boolean,
  'last_fetch_at',(select max(observations_fetched_at) from parcels),
  'waiting',(select count(*) from parcels p cross join lateral billing_status(p.user_id) b
   where p.monitoring_status='active' and (p.observations_fetched_at is null
    or p.observations_geometry_at is distinct from p.geometry_updated_at
    or p.observations_fetched_at < now() - make_interval(days => b.monitoring_interval_days + 1))),
  'processing_units',(select coalesce(sum(processing_units),0) from source_usage
   where month=date_trunc('month',now())::date),
  'processing_units_limit',?::float8,
  'failed_jobs',(select count(*) from failed_jobs),
  'failed_billing_events',(select count(*) from billing_events where processed_at is null or error is not null)))`

func Overview(r *web.Request) *web.Response {
	if err := logAccess(r, "overview", ""); err != nil {
		return web.Fail(err)
	}
	monitoring := services.From(r).Monitoring
	raw, err := db.SelectOne[string](r, `
  with upcoming as (
    select `+subscription+` as item `+subscriptionFrom+`
    where ? and `+renews+` and s.starts_at <= now() and s.ends_at is not null
    order by s.ends_at,s.public_id limit 10
  )
  select (`+totals+` || jsonb_build_object('users',(select count(*) from users),
   'active_subscriptions',count(*),
   'renewals_30d',count(*) filter (where `+renews+` and s.ends_at <= now()+interval '30 days'),
   'upcoming',coalesce((select jsonb_agg(item) from upcoming),'[]')))::text
  from subscriptions s where `+valid, r.User[models.User]().Allows(models.ReadSubscriptions), monitoring.Enabled, monitoring.MonthlyPU)
	if err != nil {
		return web.Fail(err)
	}
	return web.JSON(json.RawMessage(raw))
}

type resource struct{ alias, fields, from string }

var users = resource{"u", user, " from users u "}
var subscriptions = resource{"s", subscription, subscriptionFrom}
var logs = resource{"a", audit, " from admin_access_logs a left join users u on u.id=a.actor_id "}

func User(r *web.Request) *web.Response          { return users.show(r, "user") }
func Subscription(r *web.Request) *web.Response  { return subscriptions.show(r, "subscription") }
func Users(r *web.Request) *web.Response         { return users.index(r, "users") }
func Subscriptions(r *web.Request) *web.Response { return subscriptions.index(r, "subscriptions") }
func AuditLog(r *web.Request) *web.Response      { return logs.index(r, "audit_log") }

func (res resource) show(r *web.Request, action string) *web.Response {
	id := r.PathValue(action + "Id")
	if _, err := uuid.Parse(id); err != nil {
		return web.Fail(missing)
	}
	if err := logAccess(r, action, id); err != nil {
		return web.Fail(err)
	}
	raw, err := db.SelectOne[string](r, "select "+res.fields+"::text"+res.from+"where "+res.alias+".public_id=?", id)
	if db.IsNotFound(err) {
		return web.Fail(missing)
	}
	if err != nil {
		return web.Fail(err)
	}
	return web.JSON(json.RawMessage(raw))
}

func (res resource) index(r *web.Request, action string) *web.Response {
	params := r.URL.Query()
	target := ""
	filters := " where true"
	args := []any{}
	if q := strings.TrimSpace(params.Get("q")); q != "" {
		if utf8.RuneCountInString(q) > 120 {
			return web.Fail(invalid)
		}
		filters += " and strpos(lower(u.name || ' ' || u.email),lower(?))>0"
		args = append(args, q)
	}
	if res == users && params.Get("role") != "" {
		filters += " and u.role=?"
		args = append(args, params.Get("role"))
	}
	if res == users && params.Get("suspended") != "" {
		value := params.Get("suspended")
		if value != "true" && value != "false" {
			return web.Fail(invalid)
		}
		filters += " and u.suspended=?"
		args = append(args, value == "true")
	}
	if res == subscriptions {
		if target = params.Get("user_id"); target != "" {
			if _, err := uuid.Parse(target); err != nil {
				return web.Fail(invalid)
			}
			filters += " and u.public_id=?"
			args = append(args, target)
		}
		if source := params.Get("source"); source != "" {
			filters += " and s.source=?"
			args = append(args, source)
		}
		if status := params.Get("status"); status != "" {
			filters += " and " + state + "=?"
			args = append(args, status)
		}
	}
	id := res.alias + ".public_id"
	order, after := id+" desc", id+" < ?"
	switch params.Get("sort") {
	case "", "newest":
		if res == subscriptions {
			order = "s.created_at desc,s.public_id desc"
			after = "(s.created_at,s.public_id) < (select created_at,public_id from subscriptions where public_id=?)"
		}
	case "oldest":
		order, after = id, id+" > ?"
		if res == subscriptions {
			order = "s.created_at,s.public_id"
			after = "(s.created_at,s.public_id) > (select created_at,public_id from subscriptions where public_id=?)"
		}
	case "ends_at":
		if res != subscriptions {
			return web.Fail(invalid)
		}
		order = "s.ends_at,s.public_id"
		after = `(coalesce(s.ends_at,'infinity'),s.public_id) >
   (select coalesce(ends_at,'infinity'), public_id from subscriptions where public_id=?)`
	default:
		return web.Fail(invalid)
	}
	if cursor := params.Get("cursor"); cursor != "" {
		if _, err := uuid.Parse(cursor); err != nil {
			return web.Fail(invalid)
		}
		filters += " and " + after
		args = append(args, cursor)
	}
	limit, err := strconv.Atoi(params.Get("limit"))
	if err != nil || limit < 1 {
		limit = page.DefaultLimit
	}
	limit = min(limit, page.MaxLimit)
	if err := logAccess(r, action, target); err != nil {
		return web.Fail(err)
	}
	// Delovi SQL-a su konstante, vrednosti iz zahteva su parametri.
	query := "select " + id + "::text as cursor_id," + res.fields + "::text as payload" + res.from + filters + " order by " + order + " limit ?"
	rows, err := db.Select[struct {
		CursorID string
		Payload  string
	}](r, query, append(args, limit+1)...)
	if err != nil {
		return web.Fail(err)
	}
	result := page.List[json.RawMessage, page.Meta]{Data: make([]json.RawMessage, 0, len(rows))}
	if len(rows) > limit {
		result.Meta.NextCursor = &rows[limit-1].CursorID
		rows = rows[:limit]
	}
	for _, row := range rows {
		result.Data = append(result.Data, json.RawMessage(row.Payload))
	}
	return web.JSON(result)
}
