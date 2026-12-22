package alerts

import (
	"cmp"
	"math"
	"slices"
	"sort"
	"time"

	"app/observations"
)

// Detektor promene: merenja jedne parcele ulaz, upozorenja izlaz. Prenet 1:1 iz
// analysis/src/noro_analysis/detector.py (faza 0, commit c051aef), gde su pravila i pragovi izabrani i
// ocenjeni (analysis/RESULTS.md). Ko menja pravila, menja ih prvo tamo, pa ovde, a test
// TestDetectorMatchesAnalysis proverava da oba daju ista upozorenja.
//
// Kako radi:
//  1. Snimak je upotrebljiv ako je dovoljno piksela bez oblaka i senka ne pokriva previše.
//  2. Osnovica za snimak je medijana istog indeksa iste serije (senzora) na upotrebljivim
//     snimcima iz prethodnih godina, u istom dobu godine (± SeasonDays).
//  3. Snimak je sumnjiv kad je bar jedan gledani indeks pao ispod osnovice za više od praga;
//     u vegetaciji važi InSeason, van nje OffSeason (NaN: indeks se tada ne gleda).
//  4. Upozorenje ide kad je Confirmations gledanih snimaka zaredom sumnjivo.
//  5. Posle upozorenja osnovica kreće iznova od prvog sumnjivog snimka, a optika se ponovo
//     ocenjuje tek kad je prozor osnovice ceo (WaitFullBaseline).
//  6. Sumnjivi snimci na kraju serije, kojih je još manje od Confirmations, su kandidat:
//     moguća promena koja čeka potvrdu (odluka 0017).

// Limit je prag pada za jedan indeks (NDVI i NBR u jedinicama indeksa, VV i VH u dB).
type Limit struct {
	Index     string
	InSeason  float64
	OffSeason float64
}

type Settings struct {
	Limits    []Limit
	Season    []time.Month // meseci vegetacije, u kojima važi Limit.InSeason
	Statistic string       // mean, p2 ... p90
	// RelativeTo: ako je zadato, meri se razlika Statistic − RelativeTo istog snimka (npr.
	// p5 − p50: koliko je donji deo parcele ispod njene sredine). Seča na delu parcele spusti
	// samo donji deo, a suša, žutilo i izmaglica pomere celu parcelu.
	RelativeTo       string
	MinValidFraction float64
	MaxShadow        float64 // 1: senka ne isključuje snimak (sveže zgarište je često "senka")
	SeasonDays       int
	MinBaseline      int // najmanje snimaka u osnovici
	Confirmations    int
	// WaitFullBaseline: posle upozorenja se snimci ne ocenjuju dok ne prođe godina i SeasonDays
	// od prvog sumnjivog. Ranije bi prozor osnovice bio odsečen na početku: maj bi se poredio
	// samo sa kasnijim, zelenijim danima, pa bi kasno listanje izgledalo kao nova seča. Radar
	// ne čeka: listanje ga ne vara, a čekanje bi odložilo novu zimsku seču.
	WaitFullBaseline bool
}

// Podešavanja iz faze 0. Optika: pad od 0,2 u maju–septembru, dva snimka zaredom. Deo
// parcele: donjih 5% parcele padne 0,2 više od njene medijane, četiri snimka zaredom (seča na
// 10–30% parcele ne pomeri medijanu; analysis/RESULTS.md, "Seča na delu parcele"). Radar: pad VH od 2,5 dB cele godine, tri snimka zaredom
// iz oba prolaza.
var (
	Optical = Settings{
		Limits:    []Limit{{"ndvi", 0.2, math.NaN()}, {"nbr", 0.2, math.NaN()}},
		Season:    []time.Month{time.May, time.June, time.July, time.August, time.September},
		Statistic: "p50", MinValidFraction: 0.8, MaxShadow: 1, SeasonDays: 30, MinBaseline: 3, Confirmations: 2, WaitFullBaseline: true,
	}
	Partial = Settings{
		Limits:    Optical.Limits,
		Season:    Optical.Season,
		Statistic: "p5", RelativeTo: "p50", MinValidFraction: 0.8, MaxShadow: 1, SeasonDays: 30, MinBaseline: 3, Confirmations: 4, WaitFullBaseline: true,
	}
	Radar = Settings{
		Limits:    []Limit{{"vh", 2.5, 2.5}},
		Season:    Optical.Season,
		Statistic: "p50", MinValidFraction: 0.8, MaxShadow: 1, SeasonDays: 30, MinBaseline: 3, Confirmations: 3,
	}
)

// SameChangeDays: promena koju drugi senzor javi u tom roku posle prvog je ista promena.
const SameChangeDays = 183

// Detection je otkrivena promena.
type Detection struct {
	LastClear time.Time          // poslednji gledani snimak pre promene; nula ako ga nema
	FirstSeen time.Time          // prvi sumnjiv snimak
	LastSeen  time.Time          // poslednji sumnjiv snimak
	Confirmed time.Time          // snimak koji je potvrdio promenu; tada ide upozorenje. Nula kod kandidata
	Drops     map[string]float64 // srednji pad po indeksu na potvrdnim snimcima
	Sensors   []string           // serije čiji su snimci potvrdili promenu
	// PausedUntil je dan od kog pravilo koje je našlo promenu ponovo ocenjuje snimke (najkasniji,
	// kad ju je našlo više pravila). Nula ako nijedno ne čeka, i kod kandidata.
	PausedUntil time.Time
}

// Optical kaže da li je promenu video Sentinel-2.
func (d Detection) Optical() bool {
	return slices.Contains(d.Sensors, observations.SensorS2)
}

// Radar kaže da li je promenu video Sentinel-1.
func (d Detection) Radar() bool {
	return slices.ContainsFunc(d.Sensors, func(s string) bool { return s != observations.SensorS2 })
}

// DetectParcel su promene na parceli iz optike (cela parcela i njen deo) i radara, svaki sa
// svojim podešavanjima; partial nil isključuje pravilo za deo parcele. Ista promena viđena na
// više načina je jedna, sa prvim datumom i svim senzorima. Drugi rezultat je kandidat: moguća
// promena koju nijedno pravilo još nije potvrdilo (nil ako je nema).
func DetectParcel(samples []observations.Sample, optical, radar Settings, partial *Settings) ([]Detection, *Detection) {
	fromOptical, fromRadar := bySource(samples)
	var found, pending []Detection
	collect := func(samples []observations.Sample, s Settings) {
		f, p := Detect(samples, s)
		found = append(found, f...)
		if p != nil {
			pending = append(pending, *p)
		}
	}
	collect(fromOptical, optical)
	collect(fromRadar, radar)
	if partial != nil {
		collect(fromOptical, *partial)
	}
	sort.SliceStable(found, func(i, j int) bool { return found[i].Confirmed.Before(found[j].Confirmed) })

	var merged []Detection
	for _, d := range found {
		if n := len(merged); n > 0 && days(merged[n-1].Confirmed, d.Confirmed) <= SameChangeDays {
			merged[n-1] = merge(merged[n-1], d)
			continue
		}
		merged = append(merged, d)
	}

	return merged, candidate(merged, pending)
}

// bySource deli merenja na optiku i radar.
func bySource(samples []observations.Sample) (optical, radar []observations.Sample) {
	for _, s := range samples {
		if s.Sensor == observations.SensorS2 {
			optical = append(optical, s)
		} else {
			radar = append(radar, s)
		}
	}

	return optical, radar
}

// Coverage kaže šta je pregledano: koliko je snimaka bilo upotrebljivo i od kada detektor ima
// sa čim da ih poredi.
type Coverage struct {
	Images       int
	First, Last  time.Time // nula bez snimaka
	ComparedFrom time.Time // nula dok nijedno pravilo nema dovoljno snimaka da potvrdi promenu
}

// CoverageOf je pregled merenja parcele, istim pravilima upotrebljivosti kao u detektoru.
func CoverageOf(samples []observations.Sample, optical, radar Settings) Coverage {
	var c Coverage
	add := func(samples []observations.Sample, s Settings) {
		usable := anomalies(samples, s)
		if len(usable) == 0 {
			return
		}
		c.Images += len(usable)
		if first := usable[0].acquired; c.First.IsZero() || first.Before(c.First) {
			c.First = first
		}
		if last := usable[len(usable)-1].acquired; last.After(c.Last) {
			c.Last = last
		}
		compared := watchedRows(usable, s)
		if len(compared) < s.Confirmations {
			return
		}
		if from := compared[0].acquired; c.ComparedFrom.IsZero() || from.Before(c.ComparedFrom) {
			c.ComparedFrom = from
		}
	}
	fromOptical, fromRadar := bySource(samples)
	add(fromOptical, optical)
	add(fromRadar, radar)

	return c
}

// candidate spaja nepotvrđene nizove svih pravila u jednu moguću promenu. Niz koji počinje
// u roku SameChangeDays od poslednje potvrđene promene je ta ista promena, pa nije kandidat.
func candidate(found []Detection, pending []Detection) *Detection {
	var out *Detection
	for _, p := range pending {
		if n := len(found); n > 0 && days(found[n-1].Confirmed, p.FirstSeen) <= SameChangeDays {
			continue
		}
		if out == nil {
			out = &p
			continue
		}
		m := merge(*out, p)
		out = &m
	}

	return out
}

// merge je ista promena viđena na dva načina: prvi datum, svi senzori i padovi. Potvrda je od
// prve (a).
func merge(a, b Detection) Detection {
	drops := map[string]float64{}
	for k, v := range b.Drops {
		drops[k] = v
	}
	for k, v := range a.Drops {
		drops[k] = v
	}
	lastClear := a.LastClear
	if b.FirstSeen.Before(a.FirstSeen) {
		lastClear = b.LastClear
	}
	lastSeen := a.LastSeen
	if b.LastSeen.After(lastSeen) {
		lastSeen = b.LastSeen
	}

	pausedUntil := a.PausedUntil
	if b.PausedUntil.After(pausedUntil) {
		pausedUntil = b.PausedUntil
	}

	return Detection{
		PausedUntil: pausedUntil,
		LastClear:   lastClear, FirstSeen: minTime(a.FirstSeen, b.FirstSeen), LastSeen: lastSeen, Confirmed: a.Confirmed,
		Drops: drops, Sensors: unique(append(slices.Clone(a.Sensors), b.Sensors...)),
	}
}

// Detect su promene jedne grupe serija, hronološki, i nepotvrđen niz na kraju serije (nil ako
// ga nema). Posle promene stanje posle nje je nova normala: osnovica se gradi samo od snimaka
// od prvog sumnjivog nadalje. Uz WaitFullBaseline se ni nova promena ni kandidat ne traže dok
// se ta osnovica ne skupi.
func Detect(samples []observations.Sample, s Settings) ([]Detection, *Detection) {
	var found []Detection
	part := samples
	var judgeFrom time.Time
	for {
		d, ok, pending := firstDetection(part, s, judgeFrom)
		if !ok {
			return found, pending
		}
		if len(found) > 0 && !d.FirstSeen.After(found[len(found)-1].FirstSeen) {
			return found, nil
		}
		if s.WaitFullBaseline {
			judgeFrom = s.JudgedAgain(d.FirstSeen)
			d.PausedUntil = judgeFrom
		}
		found = append(found, d)
		part = slices.DeleteFunc(slices.Clone(samples), func(x observations.Sample) bool { return x.Acquired.Before(d.FirstSeen) })
	}
}

// JudgedAgain je dan od kog je posle promene prozor nove osnovice ceo (WaitFullBaseline).
func (s Settings) JudgedAgain(firstSeen time.Time) time.Time {
	return firstSeen.AddDate(0, 0, 365+s.SeasonDays)
}

type anomaly struct {
	acquired time.Time
	sensor   string
	deltas   []float64 // po Settings.Limits; NaN kad nema vrednosti ili osnovice
}

func anomalies(samples []observations.Sample, s Settings) []anomaly {
	// serija → dan → indeks → vrednost (prva neprazna, kao pivot_table sa "first")
	series := map[string]map[time.Time]map[string]float64{}
	for _, x := range samples {
		if x.ValidFraction < s.MinValidFraction || (x.SclShadow != nil && *x.SclShadow > s.MaxShadow) {
			continue
		}
		v := x.Statistic(s.Statistic)
		if s.RelativeTo != "" {
			v -= x.Statistic(s.RelativeTo)
		}
		if math.IsNaN(v) {
			continue
		}
		if series[x.Sensor] == nil {
			series[x.Sensor] = map[time.Time]map[string]float64{}
		}
		if series[x.Sensor][x.Acquired] == nil {
			series[x.Sensor][x.Acquired] = map[string]float64{}
		}
		if _, seen := series[x.Sensor][x.Acquired][x.Index]; !seen {
			series[x.Sensor][x.Acquired][x.Index] = v
		}
	}

	var out []anomaly
	for sensor, byDay := range series {
		dates := make([]time.Time, 0, len(byDay))
		for d := range byDay {
			dates = append(dates, d)
		}
		slices.SortFunc(dates, func(a, b time.Time) int { return a.Compare(b) })
		rows := make([]anomaly, len(dates))
		for i, d := range dates {
			rows[i] = anomaly{acquired: d, sensor: sensor, deltas: make([]float64, len(s.Limits))}
		}
		for k, l := range s.Limits {
			for i, d := range dates {
				v, ok := byDay[d][l.Index]
				rows[i].deltas[k] = math.NaN()
				if !ok {
					continue
				}
				var base []float64
				for _, other := range dates {
					w, ok := byDay[other][l.Index]
					if ok && other.Year() < d.Year() && seasonGap(other, d) <= s.SeasonDays {
						base = append(base, w)
					}
				}
				if len(base) >= s.MinBaseline {
					rows[i].deltas[k] = v - median(base)
				}
			}
		}
		out = append(out, rows...)
	}
	slices.SortStableFunc(out, func(a, b anomaly) int {
		return cmp.Or(a.acquired.Compare(b.acquired), cmp.Compare(a.sensor, b.sensor))
	})

	return out
}

// row je gledani snimak: bar jedan indeks ima osnovicu i prag za to doba godine.
type row struct {
	anomaly
	watched    []bool
	suspicious bool
}

func watchedRows(usable []anomaly, s Settings) []row {
	var rows []row
	for _, a := range usable {
		r := row{anomaly: a, watched: make([]bool, len(s.Limits))}
		inSeason := slices.Contains(s.Season, a.acquired.Month())
		any := false
		for k, l := range s.Limits {
			limit := -l.OffSeason
			if inSeason {
				limit = -l.InSeason
			}
			r.watched[k] = !math.IsNaN(a.deltas[k]) && !math.IsNaN(limit)
			any = any || r.watched[k]
			r.suspicious = r.suspicious || (r.watched[k] && a.deltas[k] <= limit)
		}
		if any {
			rows = append(rows, r)
		}
	}

	return rows
}

// firstDetection je prva potvrđena promena; kad je nema, treći rezultat je nepotvrđen niz
// sumnjivih snimaka na kraju serije. Snimci pre judgeFrom ulaze u osnovicu, ali se ne ocenjuju.
func firstDetection(samples []observations.Sample, s Settings, judgeFrom time.Time) (Detection, bool, *Detection) {
	usable := slices.DeleteFunc(anomalies(samples, s), func(a anomaly) bool { return a.acquired.Before(judgeFrom) })
	rows := watchedRows(usable, s)

	summarize := func(span []row, before int) Detection {
		d := Detection{FirstSeen: span[0].acquired, LastSeen: span[len(span)-1].acquired, Drops: map[string]float64{}}
		if before >= 0 {
			d.LastClear = rows[before].acquired
		}
		for k, l := range s.Limits {
			sum, n := 0.0, 0
			for _, x := range span {
				if x.watched[k] {
					sum, n = sum-x.deltas[k], n+1
				}
			}
			if n > 0 {
				d.Drops[l.Index] = sum / float64(n)
			}
		}
		for _, x := range span {
			d.Sensors = append(d.Sensors, x.sensor)
		}
		d.Sensors = unique(d.Sensors)

		return d
	}

	run := 0
	for i, r := range rows {
		if !r.suspicious {
			run = 0
			continue
		}
		run++
		if run < s.Confirmations {
			continue
		}
		d := summarize(rows[i-run+1:i+1], i-run)
		d.Confirmed = r.acquired

		return d, true, nil
	}
	if run > 0 {
		n := len(rows)
		p := summarize(rows[n-run:], n-run-1)

		return Detection{}, false, &p
	}

	return Detection{}, false, nil
}

// seasonGap je razmak u danima u godini, preko kraja godine (kao u analysis/: modulo 365).
func seasonGap(a, b time.Time) int {
	x := ((a.YearDay()-b.YearDay()+182)%365+365)%365 - 182
	if x < 0 {
		return -x
	}

	return x
}

func median(v []float64) float64 {
	v = slices.Clone(v)
	slices.Sort(v)
	n := len(v)
	if n%2 == 1 {
		return v[n/2]
	}

	return (v[n/2-1] + v[n/2]) / 2
}

func days(from, to time.Time) int {
	return int(to.Sub(from).Hours() / 24)
}

func minTime(a, b time.Time) time.Time {
	if b.Before(a) {
		return b
	}

	return a
}

func unique(s []string) []string {
	var out []string
	for _, x := range s {
		if !slices.Contains(out, x) {
			out = append(out, x)
		}
	}

	return out
}
