# Rise Above NMEA

Windows program that reads NMEA 2000 through a Yacht Devices YDWG-02 (RAW protocol), saves a record to the "NMEA Log" tab every 10 minutes, and answers the running log when it opens. It calls `api/nmea.ts`.

Build (Go 1.26+, any system):

    go run github.com/tc-hib/go-winres@latest make --arch amd64
    CGO_ENABLED=0 GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-s -w -H windowsgui" -o "Rise Above NMEA.exe" .

Tests use `sim.js`, which needs `npm i --no-save @canboat/canboatjs`. `node sim.js` also serves simulated traffic on TCP 1457.
