module RecordSetter exposing (..)


s_background : a -> { b | background : a } -> { b | background : a }
s_background value__ record__ =
    { record__ | background = value__ }


s_body : a -> { b | body : a } -> { b | body : a }
s_body value__ record__ =
    { record__ | body = value__ }


s_error : a -> { b | error : a } -> { b | error : a }
s_error value__ record__ =
    { record__ | error = value__ }


s_expect : a -> { b | expect : a } -> { b | expect : a }
s_expect value__ record__ =
    { record__ | expect = value__ }


s_foreground : a -> { b | foreground : a } -> { b | foreground : a }
s_foreground value__ record__ =
    { record__ | foreground = value__ }


s_headers : a -> { b | headers : a } -> { b | headers : a }
s_headers value__ record__ =
    { record__ | headers = value__ }


s_init : a -> { b | init : a } -> { b | init : a }
s_init value__ record__ =
    { record__ | init = value__ }


s_label : a -> { b | label : a } -> { b | label : a }
s_label value__ record__ =
    { record__ | label = value__ }


s_method : a -> { b | method : a } -> { b | method : a }
s_method value__ record__ =
    { record__ | method = value__ }


s_name : a -> { b | name : a } -> { b | name : a }
s_name value__ record__ =
    { record__ | name = value__ }


s_pending : a -> { b | pending : a } -> { b | pending : a }
s_pending value__ record__ =
    { record__ | pending = value__ }


s_subscriptions : a -> { b | subscriptions : a } -> { b | subscriptions : a }
s_subscriptions value__ record__ =
    { record__ | subscriptions = value__ }


s_timeout : a -> { b | timeout : a } -> { b | timeout : a }
s_timeout value__ record__ =
    { record__ | timeout = value__ }


s_tracker : a -> { b | tracker : a } -> { b | tracker : a }
s_tracker value__ record__ =
    { record__ | tracker = value__ }


s_update : a -> { b | update : a } -> { b | update : a }
s_update value__ record__ =
    { record__ | update = value__ }


s_url : a -> { b | url : a } -> { b | url : a }
s_url value__ record__ =
    { record__ | url = value__ }


s_view : a -> { b | view : a } -> { b | view : a }
s_view value__ record__ =
    { record__ | view = value__ }


s_workouts : a -> { b | workouts : a } -> { b | workouts : a }
s_workouts value__ record__ =
    { record__ | workouts = value__ }
