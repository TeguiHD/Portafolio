package main

import (
	"fmt"
	"time"
	_ "time/tzdata"
)

func main() {
	z, _ := time.LoadLocation("America/Santiago")
	u := func(t time.Time) string { return t.UTC().Format("2006-01-02T15:04Z") }
	d := time.Date(2027, 4, 3, 23, 30, 0, 0, z)
	fmt.Printf("{\"quien\":\"Go\",\"repetida\":%q,\"inexistente\":%q,\"hora\":%q,\"dia\":%q}\n", u(d), u(time.Date(2027, 9, 5, 0, 30, 0, 0, z)), u(d.Add(time.Hour)), u(time.Date(2027, 4, 3, 12, 0, 0, 0, z).AddDate(0, 0, 1)))
}
