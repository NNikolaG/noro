package commands

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"strconv"
	"strings"

	"go.laravel.com/console"

	"app/parcels"
)

// CoverageSet dodaje, menja ili isključuje zemlju ili region koji Noro pokriva (odluka 0019).
type CoverageSet struct {
	code   string
	name   string
	bounds string
	off    bool
}

func (*CoverageSet) Name() string { return "coverage:set" }
func (*CoverageSet) Description() string {
	return "Dodaj, izmeni ili isključi zemlju ili region koji pratimo"
}

func (s *CoverageSet) Flags(flags *flag.FlagSet) {
	flags.StringVar(&s.code, "code", "", "Kod (npr. hu)")
	flags.StringVar(&s.name, "name", "", "Naziv za prikaz (npr. Mađarska)")
	flags.StringVar(&s.bounds, "bounds", "", "Okvir u stepenima: zapad,jug,istok,sever")
	flags.BoolVar(&s.off, "off", false, "Isključi")
}

func (s *CoverageSet) Run(ctx context.Context, c *console.Console) error {
	if s.code == "" {
		return errors.New("navedi --code")
	}
	var bounds *[4]float64
	if s.bounds != "" {
		parts := strings.Split(s.bounds, ",")
		if len(parts) != 4 {
			return errors.New("--bounds su četiri broja: zapad,jug,istok,sever")
		}
		bounds = new([4]float64)
		for i, p := range parts {
			v, err := strconv.ParseFloat(strings.TrimSpace(p), 64)
			if err != nil {
				return fmt.Errorf("--bounds: %q nije broj", p)
			}
			bounds[i] = v
		}
	}
	if err := parcels.SetCoverage(ctx, s.code, s.name, bounds, !s.off); err != nil {
		return err
	}
	area, err := parcels.CoverageOf(ctx)
	if err != nil {
		return err
	}
	names := make([]string, 0, len(area.Places))
	for _, p := range area.Places {
		names = append(names, p.Name)
	}
	c.Successf("Pratimo: %s. Okvir: %v.", strings.Join(names, ", "), area.Bounds)

	return nil
}
