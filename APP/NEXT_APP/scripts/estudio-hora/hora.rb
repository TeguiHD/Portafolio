require "json"
ENV["TZ"] = "America/Santiago"
u = ->(t) { t.getutc.strftime("%Y-%m-%dT%H:%MZ") }
d = Time.new(2027, 4, 3, 23, 30)
puts JSON.generate(quien: "Ruby, Time", repetida: u[d], inexistente: u[Time.new(2027, 9, 5, 0, 30)], hora: u[d + 3600])
