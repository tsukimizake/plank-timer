module Palette exposing (Palette, canvas, primary, stop)

import Color
import Css


type alias Palette =
    { background : Css.Color
    , foreground : Css.Color
    }


canvas : Palette
canvas =
    { background = Color.paper, foreground = Color.ink }


primary : Palette
primary =
    { background = Color.teal, foreground = Color.white }


stop : Palette
stop =
    { background = Color.danger, foreground = Color.white }
