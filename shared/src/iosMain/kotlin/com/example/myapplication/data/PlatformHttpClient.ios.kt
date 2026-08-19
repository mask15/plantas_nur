package com.example.myapplication.data

import io.ktor.client.HttpClient
import io.ktor.client.engine.darwin.Darwin

actual fun platformHttpClient(): HttpClient = configuredHttpClient(Darwin.create())
