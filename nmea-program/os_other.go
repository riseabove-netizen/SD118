//go:build !windows

package main

import "log"

func openBrowser(string)        {}
func fatal(s string)            { log.Fatal(s) }
func setAutoStart(bool)         {}
func stayAwake()                {}
func tray(status func() string) { select {} }
