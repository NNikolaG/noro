package commands

import laravel "go.laravel.com"

var All = []laravel.Command{
	&Health{},
	&SampleParcels{},
	&ImportMunicipalities{},
	&ImportPlaces{},
	&GrantPlan{},
	&PlanProduct{},
	&CoverageSet{},
	&SetRole{},
}
