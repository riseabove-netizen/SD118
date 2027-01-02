package main

import (
	_ "embed"
	"log"
	"os"
	"time"

	"fyne.io/systray"
	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

//go:embed icon.ico
var icon []byte

const appName = "Rise Above NMEA"

func openBrowser(u string) {
	p, _ := windows.UTF16PtrFromString(u)
	verb, _ := windows.UTF16PtrFromString("open")
	if err := windows.ShellExecute(0, verb, p, nil, nil, windows.SW_SHOWNORMAL); err != nil {
		log.Println("could not open the browser:", err)
	}
}

func fatal(s string) {
	t, _ := windows.UTF16PtrFromString(s)
	c, _ := windows.UTF16PtrFromString(appName)
	windows.MessageBox(0, t, c, windows.MB_ICONERROR)
	os.Exit(1)
}

func setAutoStart(on bool) {
	k, _, err := registry.CreateKey(registry.CURRENT_USER, `Software\Microsoft\Windows\CurrentVersion\Run`, registry.SET_VALUE)
	if err != nil {
		log.Println("start with Windows:", err)
		return
	}
	defer k.Close()
	if !on {
		k.DeleteValue(appName)
		return
	}
	exe, err := os.Executable()
	if err == nil {
		err = k.SetStringValue(appName, `"`+exe+`" -background`)
	}
	if err != nil {
		log.Println("start with Windows:", err)
	}
}

var execState = windows.NewLazySystemDLL("kernel32.dll").NewProc("SetThreadExecutionState")

// stayAwake restarts the idle timer, so the computer does not sleep by itself.
func stayAwake() { execState.Call(1) } // ES_SYSTEM_REQUIRED

func tray(status func() string) {
	systray.Run(func() {
		systray.SetIcon(icon)
		systray.SetTooltip(appName)
		st := systray.AddMenuItem("Starting", "")
		st.Disable()
		systray.AddSeparator()
		open := systray.AddMenuItem("Open", "Show live values and settings")
		quit := systray.AddMenuItem("Quit", "Stop logging")
		systray.SetOnTapped(func() { openBrowser(localURL) })
		go func() {
			for {
				select {
				case <-open.ClickedCh:
					openBrowser(localURL)
				case <-quit.ClickedCh:
					log.Println("closed by the user")
					systray.Quit()
				case <-time.After(3 * time.Second):
					s := status()
					st.SetTitle(s)
					systray.SetTooltip(appName + "\n" + s)
				}
			}
		}()
	}, func() {})
}
